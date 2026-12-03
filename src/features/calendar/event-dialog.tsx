import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input, Textarea } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { useTexts } from '@/i18n'
import { cn } from '@/lib/utils'

import { addMinutesToDateTime, durationMinutesBetween, toDateKey } from './date-utils'
import { DateRangeFields } from './date-range-picker'
import { EmojiPicker } from './emoji-picker'
import { COLOR_DOT_CLASS } from './event-colors'
import { EVENT_COLORS, eventFormSchema, type CalendarEvent, type EventFormValues } from './types'

interface EventDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultDate: string
  event: CalendarEvent | null
  isSaving: boolean
  onSubmit: (values: EventFormValues, event: CalendarEvent | null) => void
  /** 기존 일정을 삭제할 때(수정 창에서만) */
  onDelete: (event: CalendarEvent) => void
}

interface EventFormProps extends Omit<EventDialogProps, 'open' | 'onOpenChange'> {
  onCancel: () => void
}

const FieldError = ({ message }: { message?: string }) =>
  message ? <p className="mt-1 text-xs text-destructive">{message}</p> : null

/** 종일을 끈 직후 기본으로 넣어줄 일정 길이(분) */
const DEFAULT_DURATION_MINUTES = 60

const HOUR_OPTIONS = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0'))
const MINUTE_STEP_OPTIONS = Array.from({ length: 12 }, (_, index) => String(index * 5).padStart(2, '0'))

const timeSelectClassName =
  'h-9 rounded-lg border bg-transparent px-1 text-sm outline-none transition-colors focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/30 [&>option]:bg-popover'

interface TimeSelectProps {
  value: string
  onChange: (value: string) => void
  /** 접근성 이름 접두사. 예: "시작 시간" */
  label: string
}

/** 시와 분을 따로 고르는 시간 선택. 분은 5분 단위로만 고를 수 있다. */
const TimeSelect = ({ value, onChange, label }: TimeSelectProps) => {
  const texts = useTexts()
  const [hour = '', minute = ''] = value ? value.split(':') : []
  // 예전에 5분 단위가 아닌 시간으로 저장된 일정도 값을 잃지 않도록 그 분을 목록에 끼워 넣는다.
  const minuteOptions =
    minute && !MINUTE_STEP_OPTIONS.includes(minute)
      ? [...MINUTE_STEP_OPTIONS, minute].sort()
      : MINUTE_STEP_OPTIONS

  return (
    <span className="flex shrink-0 items-center gap-0.5">
      <select
        aria-label={`${label} ${texts.hour}`}
        className={timeSelectClassName}
        value={hour}
        onChange={(event) => onChange(`${event.target.value}:${minute || '00'}`)}
      >
        {hour === '' && <option value="">{texts.hourPlaceholder}</option>}
        {HOUR_OPTIONS.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      <span className="text-muted-foreground">:</span>
      <select
        aria-label={`${label} ${texts.minute}`}
        className={timeSelectClassName}
        value={minute}
        onChange={(event) => onChange(`${hour || '09'}:${event.target.value}`)}
      >
        {minute === '' && <option value="">{texts.minutePlaceholder}</option>}
        {minuteOptions.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </span>
  )
}

/** 종일을 껐을 때 시작 시간 기본값. 오늘 일정이면 다음 정시, 다른 날이면 오전 9시를 제안한다. */
const suggestStartTime = (dateKey: string) => {
  const now = new Date()
  if (dateKey !== toDateKey(now)) return '09:00'
  const nextHour = now.getHours() + 1
  return nextHour >= 24 ? '23:00' : `${String(nextHour).padStart(2, '0')}:00`
}

const EventForm = ({ defaultDate, event, isSaving, onSubmit, onDelete, onCancel }: EventFormProps) => {
  // 삭제는 한 번 누르면 확인 상태로 바뀌고, 한 번 더 눌러야 실제로 지운다.
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: {
      title: event?.title ?? '',
      date: event?.date ?? defaultDate,
      endDate: event?.endDate ?? event?.date ?? defaultDate,
      startTime: event?.startTime ?? '',
      endTime: event?.endTime ?? '',
      color: event?.color ?? 'blue',
      emoji: event?.emoji ?? '',
      memo: event?.memo ?? '',
      pinned: event?.pinned ?? true,
      dday: event?.dday ?? false,
      reminderMinutes: event?.reminderMinutes ?? -1,
      // 새 일정은 기본이 종일이고, 기존 일정은 시작 시간이 없을 때만 종일이다.
      allDay: event ? !event.startTime : true,
      repeatFrequency: event?.repeat?.frequency ?? 'none',
      repeatUntil: event?.repeat?.until ?? '',
    },
  })
  const texts = useTexts()
  const color = watch('color')
  const emoji = watch('emoji')
  const allDay = watch('allDay')
  const watchedDate = watch('date')
  const watchedEndDate = watch('endDate')
  const watchedStartTime = watch('startTime')
  const watchedEndTime = watch('endTime')
  const repeatFrequency = watch('repeatFrequency')
  const isMultiDay = watchedEndDate > watchedDate

  /** 지금 입력된 시작~종료 간격(분). 알 수 없거나 올바르지 않으면 기본 길이를 쓴다. */
  const currentDurationMinutes = () => {
    const values = getValues()
    const duration = durationMinutesBetween(values.date, values.startTime, values.endDate, values.endTime)
    return duration !== null && duration > 0 ? duration : DEFAULT_DURATION_MINUTES
  }

  const changeAllDay = (next: boolean) => {
    setValue('allDay', next)
    if (next) {
      setValue('startTime', '')
      setValue('endTime', '')
      return
    }
    // 종일을 끄면 시작 시간을 채우고, 종료는 기본으로 1시간 뒤에 둔다.
    const values = getValues()
    const startTime = values.startTime || suggestStartTime(values.date)
    setValue('startTime', startTime)
    if (values.endDate > values.date) {
      // 이미 여러 날에 걸친 일정이면 기간은 유지하고 종료 시간만 시작 시간에 맞춘다.
      setValue('endTime', startTime)
      return
    }
    const end = addMinutesToDateTime(values.date, startTime, DEFAULT_DURATION_MINUTES)
    setValue('endDate', end.date)
    setValue('endTime', end.time)
  }

  /**
   * 시작일을 옮길 때 종료도 같은 간격을 유지하며 따라 옮긴다.
   * register의 onChange보다 먼저 불러야 이전 시작값을 기준으로 간격을 잴 수 있다.
   */
  const handleStartDateChange = (nextDate: string) => {
    const values = getValues()
    if (values.allDay || !values.startTime) {
      if (values.endDate < nextDate) setValue('endDate', nextDate)
      return
    }
    const end = addMinutesToDateTime(nextDate, values.startTime, currentDurationMinutes())
    setValue('endDate', end.date)
    setValue('endTime', end.time)
  }

  /**
   * 달력에서 기간을 고른 결과를 폼에 반영한다.
   * 시작일이 바뀐 단계에서는 기존 간격을 유지하며 종료를 옮기고, 종료일만 바뀐 단계에서는 그대로 넣는다.
   */
  const handleRangeChange = (nextStart: string, nextEnd: string) => {
    if (nextStart !== getValues('date')) {
      handleStartDateChange(nextStart)
      setValue('date', nextStart)
      return
    }
    setValue('endDate', nextEnd)
  }

  /** 시작 시간을 바꾸면 기존 간격을 유지한 채 종료가 따라 옮겨간다. */
  const handleStartTimeChange = (nextTime: string) => {
    const duration = currentDurationMinutes()
    const date = getValues('date')
    setValue('startTime', nextTime)
    const end = addMinutesToDateTime(date, nextTime, duration)
    setValue('endDate', end.date)
    setValue('endTime', end.time)
  }

  return (
    <form onSubmit={handleSubmit((values) => onSubmit(values, event))} className="flex flex-col gap-3">
      <div>
        <div className="flex items-center gap-2">
          <EmojiPicker value={emoji} onChange={(value) => setValue('emoji', value)} />
          <Input
            placeholder={texts.titlePlaceholder}
            autoFocus
            aria-label={texts.titlePlaceholder}
            className="min-w-0 flex-1"
            {...register('title')}
          />
        </div>
        <FieldError message={errors.title?.message ?? errors.emoji?.message} />
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm">{texts.allDay}</span>
        <Switch checked={allDay} onChange={changeAllDay} label={texts.allDay} />
      </div>
      <div className="flex flex-col gap-2">
        <DateRangeFields
          startDate={watchedDate}
          endDate={watchedEndDate}
          onChange={handleRangeChange}
          startSlot={
            !allDay ? (
              <TimeSelect label={texts.startTime} value={watchedStartTime} onChange={handleStartTimeChange} />
            ) : undefined
          }
          endSlot={
            !allDay ? (
              <TimeSelect
                label={texts.endTime}
                value={watchedEndTime}
                onChange={(value) => setValue('endTime', value)}
              />
            ) : undefined
          }
        />
        <FieldError message={errors.date?.message ?? errors.startTime?.message} />
        <FieldError message={errors.endDate?.message ?? errors.endTime?.message} />
        {isMultiDay && (
          <p className="text-xs text-muted-foreground">
            {texts.multiDayHint}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <span className="w-8 shrink-0 text-sm">{texts.repeat}</span>
          <select
            aria-label={texts.repeat}
            className={cn(timeSelectClassName, 'flex-1')}
            {...register('repeatFrequency')}
          >
            <option value="none">{texts.repeatNone}</option>
            <option value="weekly">{texts.repeatWeekly}</option>
            <option value="monthly">{texts.repeatMonthly}</option>
            <option value="yearly">{texts.repeatYearly}</option>
          </select>
          {repeatFrequency !== 'none' && (
            <Input
              type="date"
              aria-label={texts.repeatUntil}
              className="min-w-0 flex-1"
              {...register('repeatUntil')}
            />
          )}
        </div>
        {repeatFrequency !== 'none' && (
          <p className="text-xs text-muted-foreground">
            {texts.repeatHint}
            {event?.repeat && texts.repeatSeriesHint}
          </p>
        )}
        <FieldError message={errors.repeatUntil?.message} />
      </div>
      <div className="flex items-center gap-2">
        <span className="w-8 shrink-0 text-sm">{texts.alert}</span>
        <select
          aria-label={texts.alert}
          className={cn(timeSelectClassName, 'flex-1')}
          {...register('reminderMinutes', { valueAsNumber: true })}
        >
          <option value={-1}>{texts.alertNone}</option>
          <option value={0}>{texts.alertAtStart}</option>
          <option value={10}>{texts.alert10}</option>
          <option value={30}>{texts.alert30}</option>
          <option value={60}>{texts.alert60}</option>
          <option value={1440}>{texts.alertDay}</option>
        </select>
      </div>
      <div className="flex items-center gap-2" role="radiogroup" aria-label={texts.color}>
        {EVENT_COLORS.map((item) => (
          <button
            key={item}
            type="button"
            role="radio"
            aria-checked={color === item}
            aria-label={item}
            onClick={() => setValue('color', item)}
            className={cn(
              'size-6 rounded-full transition-transform duration-150 hover:scale-110 active:scale-95',
              COLOR_DOT_CLASS[item],
              color === item && 'ring-2 ring-foreground/70 ring-offset-2 ring-offset-popover',
            )}
          />
        ))}
      </div>
      <label className="flex cursor-pointer items-center justify-between gap-2">
        <span className="text-sm">
          {texts.pinToCalendar}
          <span className="block text-xs text-muted-foreground">{texts.pinDescription}</span>
        </span>
        <input type="checkbox" className="size-4 accent-primary" {...register('pinned')} />
      </label>
      <label className="flex cursor-pointer items-center justify-between gap-2">
        <span className="text-sm">
          {texts.showDday}
          <span className="block text-xs text-muted-foreground">{texts.ddayDescription}</span>
        </span>
        <input type="checkbox" className="size-4 accent-primary" {...register('dday')} />
      </label>
      <Textarea placeholder={texts.notes} aria-label={texts.notes} {...register('memo')} />
      <FieldError message={errors.memo?.message} />
      <div className="flex justify-end gap-2">
        {event && (
          <Button
            variant="destructive"
            className="mr-auto"
            onClick={() => {
              if (isConfirmingDelete) onDelete(event)
              else setIsConfirmingDelete(true)
            }}
          >
            {isConfirmingDelete ? texts.deleteConfirm : texts.delete}
          </Button>
        )}
        <Button variant="ghost" onClick={onCancel}>
          {texts.cancel}
        </Button>
        <Button type="submit" disabled={isSaving}>
          {event ? texts.save : texts.add}
        </Button>
      </div>
    </form>
  )
}

export const EventDialog = ({ open, onOpenChange, ...formProps }: EventDialogProps) => {
  const texts = useTexts()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* 창이 커도 입력 폼이 옆으로 늘어나지 않도록 너비를 제한하고 가운데에 둔다. */}
      <DialogContent className="mx-auto max-w-[400px]">
        <DialogTitle className="mb-3">{formProps.event ? texts.eventEditTitle : texts.eventAddTitle}</DialogTitle>
        <DialogDescription className="sr-only">{texts.eventDialogDescription}</DialogDescription>
        <EventForm {...formProps} onCancel={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}
