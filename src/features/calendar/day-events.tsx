import { Plus, Trash2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import { formatDateLabel } from './date-utils'
import { COLOR_DOT_CLASS } from './event-colors'
import type { CalendarEvent } from './types'

interface DayEventsProps {
  dateKey: string
  events: CalendarEvent[]
  onAdd: () => void
  onEdit: (event: CalendarEvent) => void
  onRemove: (event: CalendarEvent) => void
}

const formatTime = (event: CalendarEvent) => {
  if (!event.startTime) return '종일'
  return event.endTime ? `${event.startTime} – ${event.endTime}` : event.startTime
}

export const DayEvents = ({ dateKey, events, onAdd, onEdit, onRemove }: DayEventsProps) => (
  <section className="flex min-h-0 flex-1 flex-col border-t px-3 pt-2 pb-3">
    <div className="flex items-center justify-between pb-1">
      <h2 className="text-sm font-semibold">{formatDateLabel(dateKey)}</h2>
      <Button size="sm" variant="ghost" onClick={onAdd}>
        <Plus className="size-3.5" />
        일정 추가
      </Button>
    </div>
    {events.length === 0 ? (
      <p className="py-4 text-center text-xs text-muted-foreground">등록된 일정이 없어요</p>
    ) : (
      <ul className="-mx-1 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-1">
        {events.map((event) => (
          <li key={event.id} className="group flex items-center gap-1">
            <button
              type="button"
              onClick={() => onEdit(event)}
              className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors duration-150 hover:bg-accent active:scale-[0.99]"
            >
              <span className={cn('size-2 shrink-0 rounded-full', COLOR_DOT_CLASS[event.color])} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm">{event.title}</span>
                <span className="block text-xs text-muted-foreground">{formatTime(event)}</span>
              </span>
            </button>
            <Button
              size="icon"
              variant="destructive"
              aria-label={`${event.title} 삭제`}
              className="opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
              onClick={() => onRemove(event)}
            >
              <Trash2 className="size-3.5" />
            </Button>
          </li>
        ))}
      </ul>
    )}
  </section>
)
