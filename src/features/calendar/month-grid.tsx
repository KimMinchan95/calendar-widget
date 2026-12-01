import { memo, useMemo } from 'react'

import { cn } from '@/lib/utils'

import { COLOR_CHIP_CLASS, COLOR_DOT_CLASS } from './event-colors'
import { WEEKDAY_LABELS, getMonthGrid, monthKeyOf, toDateKey } from './date-utils'
import { MAX_PINNED_EVENTS_PER_DATE, type CalendarEvent } from './types'
import type { Density } from './density'

interface MonthGridProps {
  monthKey: string
  selectedDate: string
  eventsByDate: Map<string, CalendarEvent[]>
  onSelect: (dateKey: string) => void
  density: Density
}

const MAX_DOTS = 3

/** 밀도별 칸 크기와 칩 개수. compact는 하단 일정 목록을 넓히려고 칸을 줄이고 칩을 1개만 보인다. */
const DENSITY_STYLE = {
  comfortable: { cell: 'h-14', chips: MAX_PINNED_EVENTS_PER_DATE },
  compact: { cell: 'h-11', chips: 1 },
} as const satisfies Record<Density, { cell: string; chips: number }>

const weekdayClass = (index: number) =>
  index === 0 ? 'text-red-500' : index === 6 ? 'text-blue-500' : 'text-muted-foreground'

export const MonthGrid = memo(({ monthKey, selectedDate, eventsByDate, onSelect, density }: MonthGridProps) => {
  const days = useMemo(() => getMonthGrid(monthKey), [monthKey])
  const todayKey = toDateKey(new Date())
  const { cell, chips } = DENSITY_STYLE[density]

  return (
    <div className="px-3">
      <div className="grid grid-cols-7 pb-1">
        {WEEKDAY_LABELS.map((label, index) => (
          <div key={label} className={cn('text-center text-xs font-medium', weekdayClass(index))}>
            {label}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-0.5">
        {days.map((dateKey, index) => {
          const events = eventsByDate.get(dateKey) ?? []
          const pinnedEvents = events.filter((event) => event.pinned).slice(0, MAX_PINNED_EVENTS_PER_DATE)
          const visiblePinned = pinnedEvents.slice(0, chips)
          const hiddenPinnedCount = pinnedEvents.length - visiblePinned.length
          const unpinnedEvents = events.filter((event) => !event.pinned)
          const isCurrentMonth = monthKeyOf(dateKey) === monthKey
          const isSelected = dateKey === selectedDate
          const isToday = dateKey === todayKey
          const column = index % 7

          return (
            <button
              key={dateKey}
              type="button"
              aria-label={dateKey}
              aria-pressed={isSelected}
              onClick={() => onSelect(dateKey)}
              className={cn(
                cell,
                'flex flex-col items-center justify-start gap-px overflow-hidden rounded-lg pt-0.5 transition-colors duration-150 hover:bg-accent active:scale-95',
                // ring-inset: 테두리를 칸 안쪽에 그려서 옆 칸의 hover 배경에 가려지지 않게 한다.
                isSelected && 'bg-accent ring-1 ring-inset ring-primary/60',
                !isCurrentMonth && 'opacity-35',
              )}
            >
              <span
                className={cn(
                  'flex size-5 items-center justify-center rounded-full text-xs leading-none',
                  column === 0 && 'text-red-500',
                  column === 6 && 'text-blue-500',
                  isToday && 'bg-primary font-semibold text-primary-foreground',
                )}
              >
                {Number(dateKey.slice(8))}
              </span>
              {visiblePinned.map((event) => (
                <span
                  key={event.id}
                  title={`${event.startTime ? `${event.startTime} ` : ''}${event.title}`}
                  className={cn(
                    'block h-3 w-full truncate rounded px-0.5 text-left text-[9px] leading-3',
                    COLOR_CHIP_CLASS[event.color],
                  )}
                >
                  {event.startTime && <span className="mr-0.5 opacity-70">{event.startTime}</span>}
                  {event.title}
                </span>
              ))}
              <span className="flex h-1.5 items-center gap-0.5">
                {unpinnedEvents.slice(0, MAX_DOTS).map((event) => (
                  <span key={event.id} className={cn('size-1.5 rounded-full', COLOR_DOT_CLASS[event.color])} />
                ))}
                {hiddenPinnedCount > 0 && <span className="text-[8px] leading-none opacity-70">+{hiddenPinnedCount}</span>}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
})

MonthGrid.displayName = 'MonthGrid'
