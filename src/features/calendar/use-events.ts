import { useMemo } from 'react'
import { useMutation, useQueries, useQueryClient, type UseQueryResult } from '@tanstack/react-query'

import { shiftMonth } from './date-utils'
import { readMonthEvents, removeEvent, saveEvent } from './event-storage'
import type { CalendarEvent } from './types'

const EVENTS_KEY = ['events'] as const

const groupByDate = (results: UseQueryResult<CalendarEvent[]>[]) => {
  const eventsByDate = new Map<string, CalendarEvent[]>()
  results.forEach((result) =>
    result.data?.forEach((event) => {
      eventsByDate.set(event.date, [...(eventsByDate.get(event.date) ?? []), event])
    }),
  )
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
    mutationFn: ({ event, previousDate }: { event: CalendarEvent; previousDate?: string }) =>
      saveEvent(event, previousDate),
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
