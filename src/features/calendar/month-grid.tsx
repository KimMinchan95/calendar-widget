import { memo, useMemo } from 'react'

import { cn } from '@/lib/utils'

import { COLOR_DOT_CLASS } from './event-colors'
import { WEEKDAY_LABELS, getMonthGrid, monthKeyOf, toDateKey } from './date-utils'
import type { CalendarEvent } from './types'

interface MonthGridProps {
  monthKey: string
  selectedDate: string
  eventsByDate: Map<string, CalendarEvent[]>
  onSelect: (dateKey: string) => void
}

const MAX_DOTS = 3

const weekdayClass = (index: number) =>
  index === 0 ? 'text-red-500' : index === 6 ? 'text-blue-500' : 'text-muted-foreground'

export const MonthGrid = memo(({ monthKey, selectedDate, eventsByDate, onSelect }: MonthGridProps) => {
  const days = useMemo(() => getMonthGrid(monthKey), [monthKey])
  const todayKey = toDateKey(new Date())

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
                'flex h-11 flex-col items-center justify-start gap-0.5 rounded-lg pt-1 transition-colors duration-150 hover:bg-accent active:scale-95',
                isSelected && 'bg-accent ring-1 ring-primary/60',
                !isCurrentMonth && 'opacity-35',
              )}
            >
              <span
                className={cn(
                  'flex size-6 items-center justify-center rounded-full text-sm leading-none',
                  column === 0 && 'text-red-500',
                  column === 6 && 'text-blue-500',
                  isToday && 'bg-primary font-semibold text-primary-foreground',
                )}
              >
                {Number(dateKey.slice(8))}
              </span>
              <span className="flex h-1.5 gap-0.5">
                {events.slice(0, MAX_DOTS).map((event) => (
                  <span key={event.id} className={cn('size-1.5 rounded-full', COLOR_DOT_CLASS[event.color])} />
                ))}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
})

MonthGrid.displayName = 'MonthGrid'
