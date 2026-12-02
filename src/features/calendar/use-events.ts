import { useMemo } from 'react'
import { useMutation, useQueries, useQueryClient, type UseQueryResult } from '@tanstack/react-query'

import { eachDateInRange, shiftMonth } from './date-utils'
import { eventEndDate } from './event-range'
import { readMonthEvents, removeEvent, saveEvent } from './event-storage'
import type { CalendarEvent } from './types'

const EVENTS_KEY = ['events'] as const

const groupByDate = (results: UseQueryResult<CalendarEvent[]>[]) => {
  const eventsByDate = new Map<string, CalendarEvent[]>()
  // 기간 일정은 걸치는 달 파일마다 중복 저장되어 있으므로 id 기준으로 먼저 합친다.
  const unique = new Map<string, CalendarEvent>()
  results.forEach((result) => result.data?.forEach((event) => unique.set(event.id, event)))
  unique.forEach((event) => {
    // 기간 일정은 기간 안의 모든 날짜에서 보이도록 날짜별로 펼친다.
    eachDateInRange(event.date, eventEndDate(event)).forEach((dateKey) => {
      eventsByDate.set(dateKey, [...(eventsByDate.get(dateKey) ?? []), event])
    })
  })
  return eventsByDate
}

export const useVisibleEvents = (monthKey: string) => {
  const monthKeys = useMemo(
    () => [shiftMonth(monthKey, -1), monthKey, shiftMonth(monthKey, 1)],
    [monthKey],
  )

  return useQueries({
    queries: monthKeys.map((key) => ({
      queryKey: [...EVENTS_KEY, key],
      queryFn: () => readMonthEvents(key),
    })),
    combine: groupByDate,
  })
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
