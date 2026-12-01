import { useState } from 'react'
import { ChevronLeft, ChevronRight, Settings as SettingsIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { SettingsDialog } from '@/features/settings/settings-dialog'

import { useCalendarStore } from './calendar-store'
import { DayEvents } from './day-events'
import { formatMonthTitle } from './date-utils'
import { EventDialog } from './event-dialog'
import { MonthGrid } from './month-grid'
import type { CalendarEvent, EventFormValues } from './types'
import { useDataSync } from './use-data-sync'
import { useRemoveEvent, useSaveEvent, useVisibleEvents } from './use-events'

export const CalendarWidget = () => {
  const { viewMonth, selectedDate, moveMonth, selectDate, goToday } = useCalendarStore()
  const eventsByDate = useVisibleEvents(viewMonth)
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
    const event: CalendarEvent = {
      id: original?.id ?? crypto.randomUUID(),
      title: values.title.trim(),
      date: values.date,
      color: values.color,
      ...(values.startTime && { startTime: values.startTime }),
      ...(values.startTime && values.endTime && { endTime: values.endTime }),
      ...(values.memo.trim() && { memo: values.memo.trim() }),
    }
    saveEvent(
      { event, previousDate: original?.date },
      {
        onSuccess: () => {
          setIsEventDialogOpen(false)
          selectDate(event.date)
        },
      },
    )
  }

  return (
    <main className="widget-surface relative flex h-full flex-col overflow-hidden rounded-2xl border pt-2 shadow-lg">
      <header data-tauri-drag-region className="flex items-center justify-between px-3 pt-1 pb-2">
        <div data-tauri-drag-region className="flex items-center gap-1">
          <Button size="icon" variant="ghost" aria-label="이전 달" onClick={() => moveMonth(-1)}>
            <ChevronLeft className="size-4" />
          </Button>
          <h1 data-tauri-drag-region className="min-w-24 text-center text-base font-semibold">
            {formatMonthTitle(viewMonth)}
          </h1>
          <Button size="icon" variant="ghost" aria-label="다음 달" onClick={() => moveMonth(1)}>
            <ChevronRight className="size-4" />
          </Button>
        </div>
        <div className="flex items-center gap-1">
          <Button size="sm" variant="outline" onClick={goToday}>
            오늘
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
      />
      <DayEvents
        dateKey={selectedDate}
        events={eventsByDate.get(selectedDate) ?? []}
        onAdd={openCreate}
        onEdit={openEdit}
        onRemove={removeEvent}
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
    </main>
  )
}
