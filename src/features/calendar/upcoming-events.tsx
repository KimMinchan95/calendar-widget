import { useMemo, useState } from 'react'
import { ArrowLeft, Search } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { fill, useLanguage, useTexts } from '@/i18n'
import { cn } from '@/lib/utils'

import { addDays, formatDateLabel, toDateKey } from './date-utils'
import { COLOR_DOT_CLASS } from './event-colors'
import { formatEventSchedule } from './event-format'
import { eventEndDate, expandEventOccurrences } from './event-range'
import type { CalendarEvent } from './types'

interface UpcomingEventsProps {
  events: CalendarEvent[] | undefined
  largeText: boolean
  onBack: () => void
  onSelectDate: (dateKey: string) => void
  onEdit: (event: CalendarEvent) => void
}

/** 오늘부터 몇 일까지를 다가오는 일정으로 볼 것인지 */
const UPCOMING_DAYS = 90
const MAX_ITEMS = 100

/**
 * 오늘부터 90일 안에 시작하거나 진행 중인 일정을 날짜순으로 보여주는 목록.
 * 제목·메모로 검색할 수 있고, 반복 일정은 회차별로 펼쳐서 보여준다.
 */
export const UpcomingEvents = ({ events, largeText, onBack, onSelectDate, onEdit }: UpcomingEventsProps) => {
  const language = useLanguage()
  const texts = useTexts()
  const [query, setQuery] = useState('')

  const items = useMemo(() => {
    if (!events) return []
    const today = toDateKey(new Date())
    const rangeEnd = addDays(today, UPCOMING_DAYS)
    const keyword = query.trim().toLowerCase()
    return events
      .flatMap((event) => expandEventOccurrences(event, today, rangeEnd))
      .filter(
        (event) =>
          eventEndDate(event) >= today &&
          (!keyword ||
            event.title.toLowerCase().includes(keyword) ||
            (event.memo ?? '').toLowerCase().includes(keyword) ||
            (event.emoji ?? '').includes(keyword)),
      )
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          (a.startTime ?? '').localeCompare(b.startTime ?? '') ||
          a.title.localeCompare(b.title),
      )
      .slice(0, MAX_ITEMS)
  }, [events, query])

  return (
    <section className="flex min-h-0 flex-1 flex-col border-t px-3 pt-2 pb-3">
      <div className="flex items-center gap-1 pb-2">
        <Button size="icon" variant="ghost" aria-label={texts.backToCalendar} onClick={onBack}>
          <ArrowLeft className="size-4" />
        </Button>
        <h2 className="flex-1 text-sm font-semibold">{texts.upcomingTitle}</h2>
        <span className="text-[10px] text-muted-foreground">
          {fill(texts.nextDays, { days: UPCOMING_DAYS })}
        </span>
      </div>
      <div className="relative pb-2">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-[calc(50%+4px)] text-muted-foreground" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={texts.searchPlaceholder}
          aria-label={texts.searchLabel}
          className="pl-8"
        />
      </div>
      {events === undefined ? (
        <p className="py-4 text-center text-xs text-muted-foreground">{texts.loading}</p>
      ) : items.length === 0 ? (
        <p className="py-4 text-center text-xs text-muted-foreground">
          {query ? texts.noResults : texts.noUpcoming}
        </p>
      ) : (
        <ul className="-mx-1 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-1">
          {items.map((event) => (
            <li key={`${event.id}-${event.date}`}>
              <button
                type="button"
                onClick={() => onSelectDate(event.date)}
                onDoubleClick={() => onEdit(event)}
                title={texts.upcomingItemHint}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors duration-150 hover:bg-accent active:scale-[0.99]"
              >
                <span className={cn('size-2 shrink-0 rounded-full', COLOR_DOT_CLASS[event.color])} />
                <span className={cn('shrink-0 text-muted-foreground', largeText ? 'w-28 text-sm' : 'w-24 text-xs')}>
                  {formatDateLabel(event.date, language)}
                </span>
                <span className={cn('min-w-0 flex-1 truncate', largeText ? 'text-base' : 'text-sm')}>
                  {event.emoji && <span className="mr-1">{event.emoji}</span>}
                  {event.title}
                </span>
                <span className={cn('shrink-0 text-muted-foreground', largeText ? 'text-xs' : 'text-[10px]')}>
                  {formatEventSchedule(event, language)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
