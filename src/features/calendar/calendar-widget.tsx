import { useState } from 'react'
import { message } from '@tauri-apps/plugin-dialog'
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, Settings as SettingsIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { SettingsDialog } from '@/features/settings/settings-dialog'
import { useSettings, useUpdateSettings } from '@/features/settings/settings'
import { useWindowSize } from '@/features/settings/use-window-size'

import { useCalendarStore } from './calendar-store'
import { CompactResizeHandle } from './compact-resize-handle'
import { DayEvents } from './day-events'
import { MAX_MONTH_KEY, MIN_MONTH_KEY } from './date-utils'
import type { Density } from './density'
import { EventDialog } from './event-dialog'
import { PinLimitError } from './event-storage'
import { MonthGrid } from './month-grid'
import { MonthPicker } from './month-picker'
import type { CalendarEvent, EventFormValues } from './types'
import { useDataSync } from './use-data-sync'
import { useRemoveEvent, useSaveEvent, useVisibleEvents } from './use-events'

export const CalendarWidget = () => {
  const { viewMonth, selectedDate, moveMonth, goToMonth, selectDate, goToday } = useCalendarStore()
  const eventsByDate = useVisibleEvents(viewMonth)
  const { sizeMode, toggleSizeMode } = useWindowSize()
  const isCompact = sizeMode === 'compact'
  const density: Density = isCompact ? 'compact' : 'comfortable'
  const sizeToggleLabel = isCompact ? '지정한 크기로 보기' : 'Compact 크기로 보기'
  const settings = useSettings()
  const { mutate: updateSettings } = useUpdateSettings()
  // 달력 칸 높이는 크기 모드별로 따로 저장한다.
  const savedCellHeight = isCompact ? settings.monthCellHeightCompact : settings.monthCellHeightComfortable
  const commitCellHeight = (height: number) =>
    updateSettings(isCompact ? { monthCellHeightCompact: height } : { monthCellHeightComfortable: height })
  const resetCellHeight = () =>
    updateSettings(isCompact ? { monthCellHeightCompact: null } : { monthCellHeightComfortable: null })
  const { mutate: saveEvent, isPending: isSaving } = useSaveEvent()
  const { mutate: removeEvent } = useRemoveEvent()
  const [isEventDialogOpen, setIsEventDialogOpen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null)

  useDataSync()

  const openCreate = () => {
    setEditingEvent(null)
    setIsEventDialogOpen(true)
  }

  const openEdit = (event: CalendarEvent) => {
    setEditingEvent(event)
    setIsEventDialogOpen(true)
  }

  const submitEvent = (values: EventFormValues, original: CalendarEvent | null) => {
    // 종일 일정은 시간 값을 저장하지 않는다.
    const startTime = values.allDay ? '' : values.startTime
    const endTime = values.allDay ? '' : values.endTime
    const event: CalendarEvent = {
      id: original?.id ?? crypto.randomUUID(),
      title: values.title.trim(),
      date: values.date,
      // 하루 일정은 종료일을 따로 저장하지 않는다.
      ...(values.endDate > values.date && { endDate: values.endDate }),
      color: values.color,
      ...(values.pinned && { pinned: true }),
      ...(startTime && { startTime }),
      ...(startTime && endTime && { endTime }),
      ...(values.memo.trim() && { memo: values.memo.trim() }),
    }
    saveEvent(
      { event, previousEvent: original ?? undefined },
      {
        onSuccess: () => {
          setIsEventDialogOpen(false)
          selectDate(event.date)
        },
        onError: (error) => {
          // 고정 개수 초과는 입력 창을 유지한 채 사용자에게 이유를 알린다.
          const notice =
            error instanceof PinLimitError ? error.message : '일정을 저장하지 못했어요. 다시 시도해 주세요.'
          void message(notice, { title: '저장할 수 없어요', kind: 'warning' })
        },
      },
    )
  }

  return (
    <main className="widget-surface relative flex h-full flex-col overflow-hidden rounded-2xl border pt-2 shadow-lg">
      <header data-tauri-drag-region className="flex items-center justify-between px-3 pt-1 pb-2">
        <div data-tauri-drag-region className="flex items-center gap-1">
          <Button
            size="icon"
            variant="ghost"
            aria-label="이전 달"
            disabled={viewMonth <= MIN_MONTH_KEY}
            onClick={() => moveMonth(-1)}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <h1 className="text-base font-semibold">
            <MonthPicker monthKey={viewMonth} onSelect={goToMonth} />
          </h1>
          <Button
            size="icon"
            variant="ghost"
            aria-label="다음 달"
            disabled={viewMonth >= MAX_MONTH_KEY}
            onClick={() => moveMonth(1)}
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
        <div className="flex items-center gap-1">
          <Button size="sm" variant="outline" onClick={goToday}>
            오늘
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label={sizeToggleLabel}
            title={sizeToggleLabel}
            onClick={toggleSizeMode}
          >
            {isCompact ? <Maximize2 className="size-4" /> : <Minimize2 className="size-4" />}
          </Button>
          <Button size="icon" variant="ghost" aria-label="설정" onClick={() => setIsSettingsOpen(true)}>
            <SettingsIcon className="size-4" />
          </Button>
        </div>
      </header>
      <MonthGrid
        monthKey={viewMonth}
        selectedDate={selectedDate}
        eventsByDate={eventsByDate}
        onSelect={selectDate}
        onEditEvent={openEdit}
        density={density}
        cellHeight={savedCellHeight}
        onCellHeightCommit={commitCellHeight}
        onCellHeightReset={resetCellHeight}
      />
      <DayEvents
        dateKey={selectedDate}
        events={eventsByDate.get(selectedDate) ?? []}
        onAdd={openCreate}
        onEdit={openEdit}
        onRemove={removeEvent}
        density={density}
      />
      <EventDialog
        open={isEventDialogOpen}
        onOpenChange={setIsEventDialogOpen}
        defaultDate={selectedDate}
        event={editingEvent}
        isSaving={isSaving}
        onSubmit={submitEvent}
      />
      <SettingsDialog open={isSettingsOpen} onOpenChange={setIsSettingsOpen} />
      {isCompact && <CompactResizeHandle />}
    </main>
  )
}
