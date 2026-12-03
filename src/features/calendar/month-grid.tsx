import { memo, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent } from 'react'

import { fill, useTexts } from '@/i18n'
import { cn } from '@/lib/utils'

import { COLOR_CHIP_CLASS, COLOR_DOT_CLASS } from './event-colors'
import { addDays, diffDays, getMonthGrid, monthKeyOf, toDateKey } from './date-utils'
import { getEventDragPayload, setEventDragData } from './event-drag'
import { eventEndDate, isMultiDayEvent } from './event-range'
import { getHoliday } from './holidays'
import { MAX_PINNED_EVENTS_PER_DATE, type CalendarEvent } from './types'
import type { Density } from './density'

interface MonthGridProps {
  monthKey: string
  selectedDate: string
  eventsByDate: Map<string, CalendarEvent[]>
  onSelect: (dateKey: string) => void
  /** 고정 일정 칩을 정확히 클릭했을 때 그 일정 수정을 연다. */
  onEditEvent: (event: CalendarEvent) => void
  /** 일정을 끌어 다른 날짜 칸에 놓았을 때 그 날짜로 옮긴다. */
  onMoveEvent: (event: CalendarEvent, targetDate: string) => void
  density: Density
  /** 큰 글씨 모드 */
  largeText: boolean
  /** 사용자가 드래그로 정해 저장해 둔 칸 높이(픽셀). null이면 자동 */
  cellHeight: number | null
  onCellHeightCommit: (height: number) => void
  onCellHeightReset: () => void
}

const MAX_DOTS = 3
const GRID_ROWS = 6

/** 달력에 한 번에 보여줄 수 있는 고정 일정 칩 개수 */
const MAX_VISIBLE_CHIPS = MAX_PINNED_EVENTS_PER_DATE

/**
 * compact는 창 높이가 낮아 칩을 4줄까지 쌓으면 달력이 아래로 넘친다.
 * compact에서는 2줄까지만 보여주고 나머지는 +N으로 접는다(아래 목록에서는 모두 보인다).
 */
const visibleChipCap = (density: Density, largeText: boolean) => {
  if (density === 'compact') return largeText ? 1 : 2
  return largeText ? 3 : MAX_VISIBLE_CHIPS
}

/** 칩 줄 수(0~4)에 따라 필요한 최소 칸 높이(픽셀). 이보다 작아지면 칩이 잘리므로 드래그 하한으로 쓴다. */
const NEEDED_CELL_HEIGHT: Record<Density, readonly number[]> = {
  compact: [44, 44, 56, 68, 80],
  comfortable: [56, 56, 56, 72, 84],
}

/** 큰 글씨 모드의 최소 칸 높이. 칩은 제목 한 줄(16px)만 쓴다. */
const NEEDED_LARGE_CELL_HEIGHT: Record<Density, readonly number[]> = {
  compact: [48, 50, 50, 50, 50],
  comfortable: [60, 60, 66, 82, 82],
}

const neededCellHeightFor = (density: Density, chipRows: number, largeText: boolean) => {
  const heights = (largeText ? NEEDED_LARGE_CELL_HEIGHT : NEEDED_CELL_HEIGHT)[density]
  return heights[Math.min(chipRows, MAX_VISIBLE_CHIPS)] ?? heights[0]
}

const weekdayClass = (index: number) =>
  index === 0 ? 'text-red-500' : index === 6 ? 'text-blue-500' : 'text-muted-foreground'

interface DragState {
  startClientY: number
  startHeight: number
}

export const MonthGrid = memo(
  ({
    monthKey,
    selectedDate,
    eventsByDate,
    onSelect,
    onEditEvent,
    onMoveEvent,
    density,
    largeText,
    cellHeight,
    onCellHeightCommit,
    onCellHeightReset,
  }: MonthGridProps) => {
    const texts = useTexts()
    const weekdayLabels = texts.weekdays
    const days = useMemo(() => getMonthGrid(monthKey), [monthKey])
    const todayKey = toDateKey(new Date())
    const [dragCellHeight, setDragCellHeight] = useState<number | null>(null)
    const [dropTargetDate, setDropTargetDate] = useState<string | null>(null)
    const dragRef = useRef<DragState | null>(null)
    const latestHeightRef = useRef<number | null>(null)

    /**
     * 주(행)별로 고정 일정을 레인(lane)에 배치한다.
     * 같은 일정은 주 안의 모든 날짜에서 같은 레인에 있어야 여러 날 일정이 한 줄 막대로 이어진다.
     */
    const { lanesByDate, laneHeightsByDate, maxChipRows, extraChipHeight } = useMemo(() => {
      const byDate = new Map<string, (CalendarEvent | null)[]>()
      const heightsByDate = new Map<string, number[]>()
      let maxRows = 0
      let maxExtraHeight = 0

      for (let week = 0; week < GRID_ROWS; week += 1) {
        const weekDays = days.slice(week * 7, week * 7 + 7)
        const weekStart = weekDays[0]
        const weekEnd = weekDays[6]

        const unique = new Map<string, CalendarEvent>()
        weekDays.forEach((dateKey) =>
          (eventsByDate.get(dateKey) ?? []).forEach((event) => {
            if (event.pinned) unique.set(event.id, event)
          }),
        )
        // 시작일이 빠르고 기간이 긴 일정부터 위 레인에 둔다.
        const sorted = [...unique.values()].sort(
          (a, b) =>
            a.date.localeCompare(b.date) ||
            eventEndDate(b).localeCompare(eventEndDate(a)) ||
            (a.startTime ?? '').localeCompare(b.startTime ?? '') ||
            a.title.localeCompare(b.title),
        )

        const lanes: CalendarEvent[][] = []
        const laneOf = new Map<string, number>()
        sorted.forEach((event) => {
          const start = event.date < weekStart ? weekStart : event.date
          const end = eventEndDate(event) > weekEnd ? weekEnd : eventEndDate(event)
          const laneIndex = lanes.findIndex((laneEvents) =>
            laneEvents.every((other) => {
              const otherStart = other.date < weekStart ? weekStart : other.date
              const otherEnd = eventEndDate(other) > weekEnd ? weekEnd : eventEndDate(other)
              return end < otherStart || start > otherEnd
            }),
          )
          const assigned = laneIndex === -1 ? lanes.length : laneIndex
          if (laneIndex === -1) lanes.push([])
          lanes[assigned].push(event)
          laneOf.set(event.id, assigned)
        })

        const visibleRows = Math.min(lanes.length, visibleChipCap(density, largeText))
        maxRows = Math.max(maxRows, visibleRows)
        // 시간이 있는 일정은 제목·시간 두 줄로 표시하므로 그 레인은 두 배 높이가 필요하다.
        // 같은 주 안에서는 레인 높이를 맞춰야 여러 날 막대가 끊기지 않는다.
        const laneHeights = Array.from({ length: visibleRows }, (_, laneIndex) =>
          // 큰 글씨는 칸이 넘치지 않도록 시간 줄 없이 제목 한 줄만 쓴다.
          largeText ? 16 : (lanes[laneIndex] ?? []).some((event) => event.startTime) ? 24 : 12,
        )
        maxExtraHeight = Math.max(
          maxExtraHeight,
          largeText ? 0 : laneHeights.reduce((sum, height) => sum + height, 0) - visibleRows * 12,
        )
        weekDays.forEach((dateKey) => {
          heightsByDate.set(dateKey, laneHeights)
          const row: (CalendarEvent | null)[] = Array.from({ length: visibleRows }, () => null)
          ;(eventsByDate.get(dateKey) ?? [])
            .filter((event) => event.pinned)
            .forEach((event) => {
              const lane = laneOf.get(event.id)
              if (lane !== undefined && lane < visibleRows) row[lane] = event
            })
          byDate.set(dateKey, row)
        })
      }
      return {
        lanesByDate: byDate,
        laneHeightsByDate: heightsByDate,
        maxChipRows: maxRows,
        extraChipHeight: maxExtraHeight,
      }
    }, [days, eventsByDate, density, largeText])

    const neededCellHeight = neededCellHeightFor(density, maxChipRows, largeText) + extraChipHeight
    // 사용자가 정한 높이가 있어도 칩이 잘리는 높이 밑으로는 내려가지 않는다.
    const effectiveCellHeight = Math.max(neededCellHeight, dragCellHeight ?? cellHeight ?? 0)

    /** 창 높이를 고려한 드래그 상한. 아래 일정 목록이 최소한은 남도록 한다. */
    const clampCellHeight = (height: number) => {
      const maxByWindow = Math.floor((window.innerHeight - 190) / GRID_ROWS)
      const max = Math.max(neededCellHeight, Math.min(120, maxByWindow))
      return Math.round(Math.min(max, Math.max(neededCellHeight, height)))
    }

    const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId)
      dragRef.current = { startClientY: event.clientY, startHeight: effectiveCellHeight }
      latestHeightRef.current = effectiveCellHeight
    }

    const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current
      if (!drag) return
      // 달력 전체(6줄)가 포인터를 따라 움직이므로 이동량을 6으로 나눠 칸 높이로 환산한다.
      const height = clampCellHeight(drag.startHeight + (event.clientY - drag.startClientY) / GRID_ROWS)
      latestHeightRef.current = height
      setDragCellHeight(height)
    }

    const finishDrag = (event: PointerEvent<HTMLDivElement>) => {
      if (!dragRef.current) return
      dragRef.current = null
      event.currentTarget.releasePointerCapture(event.pointerId)
      if (latestHeightRef.current !== null) onCellHeightCommit(latestHeightRef.current)
      setDragCellHeight(null)
    }

    const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
      event.preventDefault()
      onCellHeightCommit(clampCellHeight(effectiveCellHeight + (event.key === 'ArrowDown' ? 4 : -4)))
    }

    return (
      <div className="px-3">
        <div className="grid grid-cols-7 pb-1">
          {weekdayLabels.map((label, index) => (
            <div key={label} className={cn('text-center font-medium', largeText ? 'text-sm' : 'text-xs', weekdayClass(index))}>
              {label}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-y-0.5">
          {days.map((dateKey, index) => {
            const events = eventsByDate.get(dateKey) ?? []
            const laneRow = lanesByDate.get(dateKey) ?? []
            const pinnedCount = events.filter((event) => event.pinned).length
            const hiddenPinnedCount = pinnedCount - laneRow.filter(Boolean).length
            const unpinnedEvents = events.filter((event) => !event.pinned)
            const isCurrentMonth = monthKeyOf(dateKey) === monthKey
            const isSelected = dateKey === selectedDate
            const isToday = dateKey === todayKey
            const holiday = getHoliday(dateKey)
            const column = index % 7
            // 여러 날 막대의 제목이 이 칸에서 시작하면, 제목이 옆 칸 위로 흘러 막대 전체를 쓸 수 있게 한다.
            const hasWideLabel = laneRow.some(
              (laneEvent) =>
                laneEvent !== null &&
                isMultiDayEvent(laneEvent) &&
                (dateKey === laneEvent.date || column === 0),
            )

            return (
              // 칸 안에 클릭 가능한 일정 칩(버튼)이 들어가므로 칸 자체는 button으로 두지 않는다.
              <div
                key={dateKey}
                role="button"
                tabIndex={0}
                aria-label={holiday ? `${dateKey} ${holiday}` : dateKey}
                title={holiday}
                aria-pressed={isSelected}
                onClick={() => onSelect(dateKey)}
                onKeyDown={(keyboardEvent) => {
                  if (keyboardEvent.key !== 'Enter' && keyboardEvent.key !== ' ') return
                  keyboardEvent.preventDefault()
                  onSelect(dateKey)
                }}
                onDragOver={(dragEvent) => {
                  dragEvent.preventDefault()
                  dragEvent.dataTransfer.dropEffect = 'move'
                  setDropTargetDate(dateKey)
                }}
                onDragLeave={() => setDropTargetDate((current) => (current === dateKey ? null : current))}
                onDrop={(dragEvent) => {
                  dragEvent.preventDefault()
                  setDropTargetDate(null)
                  const payload = getEventDragPayload(dragEvent.dataTransfer)
                  if (!payload) return
                  const dragged = [...eventsByDate.values()]
                    .flat()
                    .find((item) => item.id === payload.id && item.date === payload.date)
                  if (dragged) onMoveEvent(dragged, dateKey)
                }}
                style={{ height: effectiveCellHeight }}
                className={cn(
                  'flex cursor-pointer flex-col items-center justify-start gap-px overflow-hidden rounded-lg pt-0.5 transition-colors duration-150 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-primary/50 active:scale-95',
                  // ring-inset: 테두리를 칸 안쪽에 그려서 옆 칸의 hover 배경에 가려지지 않게 한다.
                  isSelected && 'bg-accent ring-1 ring-inset ring-primary/60',
                  dropTargetDate === dateKey && 'bg-primary/15 ring-1 ring-inset ring-primary/70',
                  hasWideLabel && 'relative z-10 overflow-visible',
                  !isCurrentMonth && 'opacity-35',
                )}
              >
                <span
                  className={cn(
                    'flex items-center justify-center rounded-full leading-none',
                    largeText ? 'size-6 text-base' : 'size-5 text-xs',
                    column === 0 && 'text-red-500',
                    column === 6 && 'text-blue-500',
                    holiday && 'font-medium text-red-500',
                    isToday && 'bg-primary font-semibold text-primary-foreground',
                  )}
                >
                  {Number(dateKey.slice(8))}
                </span>
                {laneRow.map((laneEvent, laneIndex) => {
                  const laneHeight = (laneHeightsByDate.get(dateKey) ?? [])[laneIndex] ?? 12
                  if (!laneEvent)
                    return (
                      <span
                        key={`empty-${laneIndex}`}
                        className="w-full"
                        style={{ height: laneHeight }}
                      />
                    )
                  const isMultiDay = isMultiDayEvent(laneEvent)
                  const isStart = dateKey === laneEvent.date
                  const isEnd = dateKey === eventEndDate(laneEvent)
                  // 제목은 시작 칸과 주가 바뀌는 칸에만 쓰고, 나머지 칸은 막대로만 이어지게 한다.
                  const showsLabel = !isMultiDay || isStart || column === 0
                  // 시간이 있는 일정은 제목을 윗줄에, 시간을 아랫줄에 따로 보여준다.
                  const chipTimeLine = largeText || !laneEvent.startTime
                    ? undefined
                    : !isMultiDay
                      ? laneEvent.endTime
                        ? `${laneEvent.startTime}~${laneEvent.endTime}`
                        : laneEvent.startTime
                      : isStart
                        ? laneEvent.startTime
                        : undefined
                  // 이 칸부터 이번 주 막대 끝(또는 일정 종료일)까지 몇 칸을 차지하는지
                  const segmentEnd = isMultiDay
                    ? (() => {
                        const weekEndDate = addDays(dateKey, 6 - column)
                        const endDate = eventEndDate(laneEvent)
                        return endDate < weekEndDate ? endDate : weekEndDate
                      })()
                    : dateKey
                  const segmentDayCount = isMultiDay ? diffDays(dateKey, segmentEnd) + 1 : 1
                  return (
                    <button
                      key={laneEvent.id}
                      type="button"
                      aria-label={
                        fill(texts.editEvent, { title: laneEvent.title })
                      }
                      title={
                        isMultiDay
                          ? `${laneEvent.date} ~ ${eventEndDate(laneEvent)} ${laneEvent.title}`
                          : `${laneEvent.startTime ? `${laneEvent.startTime} ` : ''}${laneEvent.title}`
                      }
                      draggable
                      onDragStart={(dragEvent) => setEventDragData(dragEvent.dataTransfer, laneEvent)}
                      onClick={(clickEvent) => {
                        // 칩을 눌렀을 때는 날짜 선택으로 번지지 않고 바로 수정 창을 연다.
                        clickEvent.stopPropagation()
                        onEditEvent(laneEvent)
                      }}
                      style={{ height: laneHeight }}
                      className={cn(
                        'block w-full cursor-grab truncate px-0.5 text-left align-top active:cursor-grabbing',
                        largeText ? 'text-xs leading-4' : 'text-[9px] leading-3',
                        COLOR_CHIP_CLASS[laneEvent.color],
                        // 기간 일정은 중간 칸의 모서리를 없애 옆 칸과 한 막대로 붙어 보이게 한다.
                        !isMultiDay && 'rounded',
                        isMultiDay && (isStart || column === 0) && 'rounded-l',
                        isMultiDay && (isEnd || column === 6) && 'rounded-r',
                        // 제목이 막대 전체를 쓰도록 이 칸에서는 잘라내지 않는다(막대 길이 안에서만 줄임).
                        showsLabel && segmentDayCount > 1 && 'overflow-visible',
                      )}
                    >
                      {showsLabel ? (
                        <span
                          className="flex flex-col"
                          style={
                            segmentDayCount > 1 ? { width: `${segmentDayCount * 100}%` } : undefined
                          }
                        >
                          <span className={cn('block truncate', largeText ? 'leading-4' : 'leading-3')}>
                            {laneEvent.emoji && <span className="mr-0.5">{laneEvent.emoji}</span>}
                            {laneEvent.title}
                          </span>
                          {chipTimeLine && (
                            <span className="block truncate text-[8px] leading-3 opacity-75">
                              {chipTimeLine}
                            </span>
                          )}
                        </span>
                      ) : !largeText && isEnd && laneEvent.endTime ? (
                        <span className="flex flex-col">
                          <span className="block leading-3">&nbsp;</span>
                          <span className="block truncate text-right text-[8px] leading-3 opacity-75">
                            {laneEvent.endTime}
                          </span>
                        </span>
                      ) : null}
                    </button>
                  )
                })}
                <span className="flex h-1.5 items-center gap-0.5">
                  {unpinnedEvents.slice(0, MAX_DOTS).map((event) => (
                    <span key={event.id} className={cn('size-1.5 rounded-full', COLOR_DOT_CLASS[event.color])} />
                  ))}
                  {hiddenPinnedCount > 0 && (
                    <span className={cn('leading-none opacity-70', largeText ? 'text-[11px]' : 'text-[8px]')}>
                      +{hiddenPinnedCount}
                    </span>
                  )}
                </span>
              </div>
            )
          })}
        </div>
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label={texts.resizeCalendar}
          aria-valuemin={neededCellHeight}
          aria-valuemax={120}
          aria-valuenow={effectiveCellHeight}
          title={texts.resizeCalendarHint}
          tabIndex={0}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onDoubleClick={onCellHeightReset}
          onKeyDown={handleKeyDown}
          className="group flex h-3 cursor-ns-resize touch-none items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        >
          <span className="h-1 w-10 rounded-full bg-foreground/20 transition-colors duration-150 group-hover:bg-foreground/40" />
        </div>
      </div>
    )
  },
)

MonthGrid.displayName = 'MonthGrid'
