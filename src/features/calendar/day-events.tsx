import { ArrowRight, Plus, Trash2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import { formatDateLabel } from './date-utils'
import { COLOR_DOT_CLASS } from './event-colors'
import { formatEventSchedule, formatShortDate } from './event-format'
import { eventEndDate, isMultiDayEvent } from './event-range'
import type { Density } from './density'
import type { CalendarEvent } from './types'

interface DayEventsProps {
  dateKey: string
  events: CalendarEvent[]
  onAdd: () => void
  onEdit: (event: CalendarEvent) => void
  onRemove: (event: CalendarEvent) => void
  density: Density
}

/** 밀도별 목록 스타일. compact는 한 줄에 제목과 시간을 함께 보여 한 화면에 더 많은 일정을 담는다. */
const DENSITY_STYLE = {
  comfortable: {
    section: 'pt-2 pb-3',
    row: 'items-center gap-2 px-2 py-1.5',
    title: 'block truncate text-sm',
    time: 'block text-xs text-muted-foreground',
  },
  compact: {
    // 하단 크기 조절 핸들(h-3)이 마지막 일정을 가리지 않도록 여백을 둔다.
    section: 'pt-1.5 pb-3.5',
    row: 'items-center gap-1.5 px-2 py-0.5',
    title: 'min-w-0 flex-1 truncate text-xs',
    time: 'shrink-0 text-[10px] text-muted-foreground',
  },
} as const satisfies Record<Density, Record<string, string>>

/** 기간 일정의 시작·종료 한쪽을 작은 상자로 묶어 보여주는 표기 */
const RangePart = ({ dateKey, time }: { dateKey: string; time?: string }) => (
  <span className="inline-flex items-center gap-1 rounded-md bg-foreground/10 px-1 py-px whitespace-nowrap">
    <span className="font-semibold text-foreground">{formatShortDate(dateKey)}</span>
    {time && <span>{time}</span>}
  </span>
)

/**
 * 일정의 시간·기간 표기.
 * 기간 일정은 시작과 종료를 상자로 나누고 화살표로 이어서 한눈에 구분되게 한다.
 * 종일 일정은 글자 대신 작은 배지로, 하루짜리 시간 일정은 기존처럼 텍스트로 보여준다.
 */
const ScheduleLabel = ({ event, className }: { event: CalendarEvent; className?: string }) => {
  if (isMultiDayEvent(event)) {
    return (
      <span className={cn(className, 'inline-flex items-center gap-1')}>
        <RangePart dateKey={event.date} time={event.startTime} />
        <ArrowRight className="size-3 shrink-0 text-muted-foreground" aria-hidden />
        <RangePart dateKey={eventEndDate(event)} time={event.endTime} />
      </span>
    )
  }
  if (event.startTime) return <span className={className}>{formatEventSchedule(event)}</span>
  return (
    <span
      className={cn(
        className,
        'inline-flex shrink-0 items-center rounded-full bg-foreground/10 px-1.5 py-px font-medium',
      )}
    >
      종일
    </span>
  )
}

export const DayEvents = ({ dateKey, events, onAdd, onEdit, onRemove, density }: DayEventsProps) => {
  const style = DENSITY_STYLE[density]

  return (
    <section className={cn('flex min-h-0 flex-1 flex-col border-t px-3', style.section)}>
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
            <li key={event.id} className="group relative flex items-center gap-1">
              <button
                type="button"
                onClick={() => onEdit(event)}
                className={cn(
                  'flex min-w-0 flex-1 rounded-lg text-left transition-colors duration-150 hover:bg-accent active:scale-[0.99]',
                  style.row,
                )}
              >
                <span className={cn('size-2 shrink-0 rounded-full', COLOR_DOT_CLASS[event.color])} />
                {density === 'compact' ? (
                  <>
                    <span className={style.title}>{event.title}</span>
                    {/* 삭제 버튼이 나타나는 만큼 시간을 왼쪽으로 밀어 겹치지 않게 한다(제목이 대신 줄어든다). */}
                    <ScheduleLabel
                      event={event}
                      className={cn(
                        style.time,
                        'transition-[margin] duration-150 group-hover:mr-5 group-focus-within:mr-5',
                      )}
                    />
                  </>
                ) : (
                  <span className="min-w-0 flex-1">
                    <span className={style.title}>{event.title}</span>
                    <ScheduleLabel event={event} className={style.time} />
                  </span>
                )}
              </button>
              <Button
                size="icon"
                variant="destructive"
                aria-label={`${event.title} 삭제`}
                className={cn(
                  'opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100',
                  // compact는 삭제 영역을 따로 차지하지 않고 행 오른쪽 위에 겹쳐 보여준다.
                  density === 'compact' && 'absolute top-1/2 right-1 size-6 -translate-y-1/2',
                )}
                onClick={() => onRemove(event)}
              >
                <Trash2 className={density === 'compact' ? 'size-3' : 'size-3.5'} />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
