import { dataStore } from '@/lib/data-store'

import { monthKeyOf } from './date-utils'
import type { CalendarEvent, MonthFile } from './types'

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

export const saveEvent = async (event: CalendarEvent, previousDate?: string) => {
  const targetMonth = monthKeyOf(event.date)
  const previousMonth = previousDate ? monthKeyOf(previousDate) : targetMonth

  if (previousMonth !== targetMonth) {
    const previousEvents = await readMonthEvents(previousMonth)
    await writeMonthEvents(
      previousMonth,
      previousEvents.filter((item) => item.id !== event.id),
    )
  }

  const events = await readMonthEvents(targetMonth)
  const next = events.some((item) => item.id === event.id)
    ? events.map((item) => (item.id === event.id ? event : item))
    : [...events, event]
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
