import { useEffect, useRef } from 'react'
import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from '@tauri-apps/plugin-notification'

import { addDays, parseDateKey, toDateKey } from './date-utils'
import { formatEventSchedule } from './event-format'
import { expandEventOccurrences } from './event-range'
import type { CalendarEvent } from './types'

/** 며칠 앞까지의 알림을 미리 예약해 둘 것인지 */
const SCHEDULE_AHEAD_DAYS = 7

interface PendingReminder {
  key: string
  event: CalendarEvent
  fireAt: number
}

const reminderTime = (event: CalendarEvent) => {
  const date = parseDateKey(event.date)
  const [hour, minute] = event.startTime
    ? event.startTime.split(':').map(Number)
    : [9, 0] // 종일 일정은 당일 오전 9시를 기준으로 알린다.
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, minute).getTime() -
    (event.reminderMinutes ?? 0) * 60_000
}

const collectReminders = (events: CalendarEvent[]): PendingReminder[] => {
  const now = Date.now()
  const today = toDateKey(new Date())
  const rangeEnd = addDays(today, SCHEDULE_AHEAD_DAYS)
  return events
    .filter((event) => event.reminderMinutes !== undefined)
    .flatMap((event) => expandEventOccurrences(event, today, rangeEnd))
    .map((event) => ({ key: `${event.id}@${event.date}@${event.reminderMinutes}`, event, fireAt: reminderTime(event) }))
    .filter((reminder) => reminder.fireAt > now)
    .sort((a, b) => a.fireAt - b.fireAt)
}

/**
 * 알림이 설정된 일정이 다가오면 OS 알림을 띄운다.
 * 앱이 실행 중일 때만 동작하며, 같은 회차 알림은 한 번만 보낸다.
 */
export const useEventNotifications = (events: CalendarEvent[] | undefined) => {
  const firedRef = useRef(new Set<string>())
  const permissionRef = useRef<Promise<boolean> | null>(null)

  useEffect(() => {
    if (!events) return
    const ensurePermission = () => {
      permissionRef.current ??= (async () => {
        if (await isPermissionGranted()) return true
        return (await requestPermission()) === 'granted'
      })().catch(() => false)
      return permissionRef.current
    }

    const timers = collectReminders(events).map((reminder) =>
      setTimeout(() => {
        if (firedRef.current.has(reminder.key)) return
        firedRef.current.add(reminder.key)
        void ensurePermission().then((granted) => {
          if (!granted) return
          sendNotification({
            title: reminder.event.emoji
              ? `${reminder.event.emoji} ${reminder.event.title}`
              : reminder.event.title,
            body: formatEventSchedule(reminder.event),
          })
        })
      }, reminder.fireAt - Date.now()),
    )
    return () => timers.forEach((timer) => clearTimeout(timer))
  }, [events])
}
