import { useMemo } from 'react'
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'

import { eachDateInRange, shiftMonth } from './date-utils'
import { eventEndDate, expandEventOccurrences } from './event-range'
import { readAllEvents, readMonthEvents, removeEvent, saveEvent } from './event-storage'
import type { CalendarEvent } from './types'

const EVENTS_KEY = ['events'] as const

/** 저장된 전체 일정을 읽는다. 반복 시리즈 원본을 찾는 데 쓴다. */
export const useAllEvents = () =>
  useQuery({
    queryKey: [...EVENTS_KEY, 'all'],
    queryFn: readAllEvents,
  })

/** 일정들을 [rangeStart, rangeEnd] 범위 날짜별 맵으로 펼친다(기간·반복 회차 포함). */
export const buildEventsByDate = (events: CalendarEvent[], rangeStart: string, rangeEnd: string) => {
  const eventsByDate = new Map<string, CalendarEvent[]>()
  // 기간 일정은 걸치는 달 파일마다 중복 저장되어 있으므로 id 기준으로 먼저 합친다.
  const unique = new Map(events.map((event) => [event.id, event]))
  unique.forEach((event) => {
    expandEventOccurrences(event, rangeStart, rangeEnd).forEach((occurrence) => {
      eachDateInRange(occurrence.date, eventEndDate(occurrence)).forEach((dateKey) => {
        if (dateKey < rangeStart || dateKey > rangeEnd) return
        eventsByDate.set(dateKey, [...(eventsByDate.get(dateKey) ?? []), occurrence])
      })
    })
  })
  return eventsByDate
}

export const useVisibleEvents = (monthKey: string) => {
  const monthKeys = useMemo(
    () => [shiftMonth(monthKey, -1), monthKey, shiftMonth(monthKey, 1)],
    [monthKey],
  )
  const monthEvents = useQueries({
    queries: monthKeys.map((key) => ({
      queryKey: [...EVENTS_KEY, key],
      queryFn: () => readMonthEvents(key),
    })),
    combine: (results) => results.flatMap((result) => result.data ?? []),
  })
  // 반복 시리즈는 시작 달에만 저장되므로, 오래전에 시작한 반복도 보이도록 전체 일정에서 반복만 가져온다.
  const { data: allEvents } = useAllEvents()

  const rangeStart = `${monthKeys[0]}-01`
  const rangeEnd = `${monthKeys[2]}-31`
  const candidates = new Map<string, CalendarEvent>()
  monthEvents.forEach((event) => candidates.set(event.id, event))
  allEvents?.forEach((event) => {
    if (event.repeat) candidates.set(event.id, event)
  })
  return buildEventsByDate([...candidates.values()], rangeStart, rangeEnd)
}

export const useSaveEvent = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ event, previousEvent }: { event: CalendarEvent; previousEvent?: CalendarEvent }) =>
      saveEvent(event, previousEvent),
    onSettled: () => queryClient.invalidateQueries({ queryKey: EVENTS_KEY }),
  })
}

export const useRemoveEvent = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (event: CalendarEvent) => removeEvent(event),
    onSettled: () => queryClient.invalidateQueries({ queryKey: EVENTS_KEY }),
  })
}
