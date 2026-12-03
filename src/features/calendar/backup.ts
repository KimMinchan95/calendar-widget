import { addDays } from './date-utils'
import { eventEndDate } from './event-range'
import { readAllEvents, saveEvent } from './event-storage'
import { EVENT_COLORS, type CalendarEvent, type RepeatFrequency } from './types'

interface BackupFile {
  app: 'calendar-widget'
  version: 1
  exportedAt: string
  events: CalendarEvent[]
}

/** 전체 일정을 백업 JSON 문자열로 만든다. */
export const buildBackupJson = (events: CalendarEvent[]) =>
  JSON.stringify(
    { app: 'calendar-widget', version: 1, exportedAt: new Date().toISOString(), events } satisfies BackupFile,
    null,
    2,
  )

const icsEscape = (text: string) =>
  text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')

const icsUnescape = (text: string) =>
  text.replace(/\\n/gi, '\n').replace(/\\;/g, ';').replace(/\\,/g, ',').replace(/\\\\/g, '\\')

const toIcsDate = (dateKey: string) => dateKey.replaceAll('-', '')
const toDateKey = (value: string) => `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`
const toIcsTime = (time: string) => `${time.replace(':', '')}00`

/** 전체 일정을 iCalendar(.ics) 문자열로 만든다. 반복 일정은 RRULE로 내보낸다. */
export const buildIcs = (events: CalendarEvent[]) => {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Calendar Widget//KO']
  events.forEach((event) => {
    const end = eventEndDate(event)
    lines.push(
      'BEGIN:VEVENT',
      `UID:${event.id}@calendar-widget`,
      `SUMMARY:${icsEscape(event.emoji ? `${event.emoji} ${event.title}` : event.title)}`,
    )
    if (event.startTime) {
      lines.push(`DTSTART:${toIcsDate(event.date)}T${toIcsTime(event.startTime)}`)
      // 종료 시간이 없으면 1시간 일정으로 내보낸다.
      lines.push(`DTEND:${toIcsDate(end)}T${toIcsTime(event.endTime ?? event.startTime)}`)
    } else {
      // 종일 일정의 DTEND는 종료일 다음 날(배타적)이다.
      lines.push(`DTSTART;VALUE=DATE:${toIcsDate(event.date)}`, `DTEND;VALUE=DATE:${toIcsDate(addDays(end, 1))}`)
    }
    if (event.repeat) {
      const freq = event.repeat.frequency.toUpperCase()
      const until = event.repeat.until ? `;UNTIL=${toIcsDate(event.repeat.until)}` : ''
      lines.push(`RRULE:FREQ=${freq}${until}`)
    }
    if (event.memo) lines.push(`DESCRIPTION:${icsEscape(event.memo)}`)
    lines.push('END:VEVENT')
  })
  lines.push('END:VCALENDAR')
  return lines.join('\r\n')
}

const parseIcsDateTime = (value: string) => {
  const date = toDateKey(value.slice(0, 8))
  const time = value.length >= 13 && value[8] === 'T' ? `${value.slice(9, 11)}:${value.slice(11, 13)}` : undefined
  return { date, time }
}

const isCalendarEventLike = (value: unknown): value is CalendarEvent => {
  if (typeof value !== 'object' || value === null) return false
  const event = value as Record<string, unknown>
  return (
    typeof event.id === 'string' &&
    typeof event.title === 'string' &&
    typeof event.date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(event.date) &&
    typeof event.color === 'string' &&
    (EVENT_COLORS as readonly string[]).includes(event.color)
  )
}

/** 백업 JSON 문자열을 일정 목록으로 되돌린다. 형식이 다르면 빈 배열이 아닌 오류를 던진다. */
export const parseBackupJson = (raw: string): CalendarEvent[] => {
  const parsed = JSON.parse(raw) as Partial<BackupFile>
  if (parsed.app !== 'calendar-widget' || !Array.isArray(parsed.events)) {
    throw new Error('이 앱의 백업 파일이 아니에요')
  }
  return parsed.events.filter(isCalendarEventLike)
}

/** iCalendar 문자열을 일정 목록으로 되돌린다. 시간대 표기는 무시하고 날짜·시간만 쓴다. */
export const parseIcs = (raw: string): CalendarEvent[] => {
  const unfolded = raw.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '')
  const blocks = unfolded.split('BEGIN:VEVENT').slice(1)
  const events: CalendarEvent[] = []
  blocks.forEach((block) => {
    const props = new Map<string, string>()
    block.split(/\r?\n/).forEach((line) => {
      const separator = line.indexOf(':')
      if (separator === -1) return
      const name = line.slice(0, separator).split(';')[0]
      props.set(name, line.slice(separator + 1).trim())
    })
    const dtstart = props.get('DTSTART')
    const title = props.get('SUMMARY')
    if (!dtstart || !title) return
    const start = parseIcsDateTime(dtstart)
    const dtend = props.get('DTEND')
    const endParsed = dtend ? parseIcsDateTime(dtend) : undefined
    // 종일 일정은 DTEND가 배타적이므로 하루를 빼서 포함 종료일로 바꾼다.
    const endDate = endParsed
      ? start.time
        ? endParsed.date
        : addDays(endParsed.date, -1)
      : start.date
    const rrule = props.get('RRULE') ?? ''
    const freqMatch = /FREQ=(WEEKLY|MONTHLY|YEARLY)/.exec(rrule)
    const untilMatch = /UNTIL=(\d{8})/.exec(rrule)
    const repeat = freqMatch
      ? {
          frequency: freqMatch[1].toLowerCase() as RepeatFrequency,
          ...(untilMatch ? { until: toDateKey(untilMatch[1]) } : {}),
        }
      : undefined
    events.push({
      id: (props.get('UID') ?? crypto.randomUUID()).replace(/@.*$/, '') || crypto.randomUUID(),
      title: icsUnescape(title),
      date: start.date,
      ...(endDate > start.date && { endDate }),
      ...(start.time && { startTime: start.time }),
      ...(start.time && endParsed?.time && endParsed.time !== start.time && { endTime: endParsed.time }),
      ...(repeat && { repeat }),
      color: 'blue',
      ...(props.get('DESCRIPTION') && { memo: icsUnescape(props.get('DESCRIPTION') ?? '') }),
    })
  })
  return events
}

/**
 * 가져온 일정들을 저장한다. 같은 id가 있으면 덮어쓰고, 고정 제한 등으로 실패한 개수를 함께 돌려준다.
 */
export const importEvents = async (incoming: CalendarEvent[]) => {
  const existingById = new Map((await readAllEvents()).map((event) => [event.id, event]))
  let imported = 0
  let failed = 0
  for (const event of incoming) {
    try {
      await saveEvent(event, existingById.get(event.id))
      imported += 1
    } catch {
      failed += 1
    }
  }
  return { imported, failed }
}
