import { useState } from 'react';
import { message } from '@tauri-apps/plugin-dialog';
import {
  ChevronLeft,
  ChevronRight,
  List,
  Maximize2,
  Minimize2,
  Settings as SettingsIcon,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { useTexts } from '@/i18n';
import { SettingsDialog } from '@/features/settings/settings-dialog';
import { useSettings, useUpdateSettings } from '@/features/settings/settings';
import { useWindowSize } from '@/features/settings/use-window-size';

import { useCalendarStore } from './calendar-store';
import { CompactResizeHandle } from './compact-resize-handle';
import { DayEvents } from './day-events';
import { addDays, diffDays, MAX_MONTH_KEY, MIN_MONTH_KEY } from './date-utils';
import type { Density } from './density';
import { EventDialog } from './event-dialog';
import { toSeriesEvent } from './event-range';
import { PinLimitError } from './event-storage';
import { MonthGrid } from './month-grid';
import { MonthPicker } from './month-picker';
import type { CalendarEvent, EventFormValues } from './types';
import { UpcomingEvents } from './upcoming-events';
import { useDataSync } from './use-data-sync';
import { useEventNotifications } from './use-notifications';
import { useAllEvents, useRemoveEvent, useSaveEvent, useVisibleEvents } from './use-events';

export const CalendarWidget = () => {
  const { viewMonth, selectedDate, moveMonth, goToMonth, selectDate, goToday } =
    useCalendarStore();
  const eventsByDate = useVisibleEvents(viewMonth);
  const { sizeMode, toggleSizeMode } = useWindowSize();
  const isCompact = sizeMode === 'compact';
  const density: Density = isCompact ? 'compact' : 'comfortable';
  const settings = useSettings();
  const texts = useTexts();
  const sizeToggleLabel = isCompact ? texts.viewCustomSize : texts.viewCompactSize;
  const { mutate: updateSettings } = useUpdateSettings();
  // 달력 칸 높이는 크기 모드별로 따로 저장한다.
  const savedCellHeight = isCompact
    ? settings.monthCellHeightCompact
    : settings.monthCellHeightComfortable;
  const commitCellHeight = (height: number) =>
    updateSettings(
      isCompact
        ? { monthCellHeightCompact: height }
        : { monthCellHeightComfortable: height },
    );
  const resetCellHeight = () =>
    updateSettings(
      isCompact
        ? { monthCellHeightCompact: null }
        : { monthCellHeightComfortable: null },
    );
  const { mutate: saveEvent, isPending: isSaving } = useSaveEvent();
  const { mutate: removeEvent } = useRemoveEvent();
  const [isEventDialogOpen, setIsEventDialogOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [isUpcomingOpen, setIsUpcomingOpen] = useState(false);
  const { data: allEvents } = useAllEvents();
  useEventNotifications(allEvents);

  useDataSync();

  const openCreate = () => {
    setEditingEvent(null);
    setIsEventDialogOpen(true);
  };

  // 반복 회차를 눌렀을 때는 시리즈 원본을 수정한다.
  const openEdit = (event: CalendarEvent) => {
    setEditingEvent(toSeriesEvent(event));
    setIsEventDialogOpen(true);
  };

  const handleRemove = (event: CalendarEvent) => removeEvent(toSeriesEvent(event));

  /** 수정 창에서 삭제하면 창도 함께 닫는다. */
  const handleDeleteFromDialog = (event: CalendarEvent) => {
    handleRemove(event);
    setIsEventDialogOpen(false);
  };

  /** 끌어다 놓은 날짜만큼 일정을 통째로 옮긴다. 기간·반복 일정은 기간과 시리즈를 유지한다. */
  const handleMoveEvent = (event: CalendarEvent, targetDate: string) => {
    const delta = diffDays(event.date, targetDate);
    if (delta === 0) return;
    const series = toSeriesEvent(event);
    const moved: CalendarEvent = {
      ...series,
      date: addDays(series.date, delta),
      ...(series.endDate && { endDate: addDays(series.endDate, delta) }),
      ...(series.repeat && {
        repeat: {
          ...series.repeat,
          ...(series.repeat.until && { until: addDays(series.repeat.until, delta) }),
        },
      }),
    };
    saveEvent(
      { event: moved, previousEvent: series },
      {
        onSuccess: () => selectDate(moved.date),
        onError: (error) => {
          const notice =
            error instanceof PinLimitError
              ? error.message
              : texts.moveFailedMessage;
          void message(notice, { title: texts.moveFailedTitle, kind: 'warning' });
        },
      },
    );
  };

  const submitEvent = (
    values: EventFormValues,
    original: CalendarEvent | null,
  ) => {
    // 종일 일정은 시간 값을 저장하지 않는다.
    const startTime = values.allDay ? '' : values.startTime;
    const endTime = values.allDay ? '' : values.endTime;
    const repeat =
      values.repeatFrequency === 'none'
        ? undefined
        : {
            frequency: values.repeatFrequency,
            ...(values.repeatUntil && { until: values.repeatUntil }),
          }
    const event: CalendarEvent = {
      id: original?.id ?? crypto.randomUUID(),
      title: values.title.trim(),
      date: values.date,
      // 하루 일정은 종료일을 따로 저장하지 않는다.
      ...(values.endDate > values.date && { endDate: values.endDate }),
      ...(repeat && { repeat }),
      color: values.color,
      ...(values.emoji && { emoji: values.emoji }),
      ...(values.pinned && { pinned: true }),
      ...(values.dday && { dday: true }),
      ...(values.reminderMinutes >= 0 && { reminderMinutes: values.reminderMinutes }),
      ...(startTime && { startTime }),
      ...(startTime && endTime && { endTime }),
      ...(values.memo.trim() && { memo: values.memo.trim() }),
    };
    saveEvent(
      { event, previousEvent: original ?? undefined },
      {
        onSuccess: () => {
          setIsEventDialogOpen(false);
          selectDate(event.date);
        },
        onError: (error) => {
          // 고정 개수 초과는 입력 창을 유지한 채 사용자에게 이유를 알린다.
          const notice =
            error instanceof PinLimitError
              ? error.message
              : texts.saveFailedMessage;
          void message(notice, { title: texts.saveFailedTitle, kind: 'warning' });
        },
      },
    );
  };

  return (
    <main className="widget-surface relative flex h-full flex-col overflow-hidden rounded-2xl border pt-2 shadow-lg">
      <header
        data-tauri-drag-region
        className="flex items-center justify-between px-3 pt-1 pb-2"
      >
        <div data-tauri-drag-region className="flex items-center gap-1">
          <Button
            size="icon"
            variant="ghost"
            aria-label={texts.previousMonth}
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
            aria-label={texts.nextMonth}
            disabled={viewMonth >= MAX_MONTH_KEY}
            onClick={() => moveMonth(1)}
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
        <div className="flex items-center gap-1">
          <Button size="sm" variant="outline" onClick={goToday}>
            {texts.today}
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label={texts.upcoming}
            aria-pressed={isUpcomingOpen}
            title={texts.upcoming}
            onClick={() => setIsUpcomingOpen((open) => !open)}
          >
            <List className="size-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label={sizeToggleLabel}
            title={sizeToggleLabel}
            onClick={toggleSizeMode}
          >
            {isCompact ? (
              <Maximize2 className="size-4" />
            ) : (
              <Minimize2 className="size-4" />
            )}
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label={texts.settings}
            onClick={() => setIsSettingsOpen(true)}
          >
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
        onMoveEvent={handleMoveEvent}
        density={density}
        largeText={settings.textSize === 'large'}
        cellHeight={savedCellHeight}
        onCellHeightCommit={commitCellHeight}
        onCellHeightReset={resetCellHeight}
      />
      {isUpcomingOpen ? (
        <UpcomingEvents
          largeText={settings.textSize === 'large'}
          events={allEvents}
          onBack={() => setIsUpcomingOpen(false)}
          onSelectDate={(dateKey) => {
            selectDate(dateKey);
            setIsUpcomingOpen(false);
          }}
          onEdit={openEdit}
        />
      ) : (
        <DayEvents
          dateKey={selectedDate}
          events={eventsByDate.get(selectedDate) ?? []}
          onAdd={openCreate}
          onEdit={openEdit}
          onRemove={handleRemove}
          density={density}
          largeText={settings.textSize === 'large'}
        />
      )}
      <EventDialog
        open={isEventDialogOpen}
        onOpenChange={setIsEventDialogOpen}
        defaultDate={selectedDate}
        event={editingEvent}
        isSaving={isSaving}
        onSubmit={submitEvent}
        onDelete={handleDeleteFromDialog}
      />
      <SettingsDialog open={isSettingsOpen} onOpenChange={setIsSettingsOpen} />
      {isCompact && <CompactResizeHandle />}
    </main>
  );
};
