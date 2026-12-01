import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input, Textarea } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'

import { COLOR_DOT_CLASS } from './event-colors'
import { EVENT_COLORS, eventFormSchema, type CalendarEvent, type EventFormValues } from './types'

interface EventDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultDate: string
  event: CalendarEvent | null
  isSaving: boolean
  onSubmit: (values: EventFormValues, event: CalendarEvent | null) => void
}

interface EventFormProps extends Omit<EventDialogProps, 'open' | 'onOpenChange'> {
  onCancel: () => void
}

const FieldError = ({ message }: { message?: string }) =>
  message ? <p className="mt-1 text-xs text-destructive">{message}</p> : null

const EventForm = ({ defaultDate, event, isSaving, onSubmit, onCancel }: EventFormProps) => {
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: {
      title: event?.title ?? '',
      date: event?.date ?? defaultDate,
      startTime: event?.startTime ?? '',
      endTime: event?.endTime ?? '',
      color: event?.color ?? 'blue',
      memo: event?.memo ?? '',
      pinned: event?.pinned ?? false,
      // 새 일정은 기본이 종일이고, 기존 일정은 시작 시간이 없을 때만 종일이다.
      allDay: event ? !event.startTime : true,
    },
  })
  const color = watch('color')
  const allDay = watch('allDay')

  const changeAllDay = (next: boolean) => {
    setValue('allDay', next)
    if (!next) return
    setValue('startTime', '')
    setValue('endTime', '')
  }

  return (
    <form onSubmit={handleSubmit((values) => onSubmit(values, event))} className="flex flex-col gap-3">
      <div>
        <Input placeholder="제목" autoFocus aria-label="제목" {...register('title')} />
        <FieldError message={errors.title?.message} />
      </div>
      <div>
        <Input type="date" aria-label="날짜" {...register('date')} />
        <FieldError message={errors.date?.message} />
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm">종일</span>
        <Switch checked={allDay} onChange={changeAllDay} label="종일" />
      </div>
      {!allDay && (
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Input type="time" aria-label="시작 시간" {...register('startTime')} />
          </div>
          <div>
            <Input type="time" aria-label="종료 시간 (선택)" {...register('endTime')} />
          </div>
          <div className="col-span-2 -mt-1">
            <FieldError message={errors.startTime?.message ?? errors.endTime?.message} />
            <p className="text-xs text-muted-foreground">종료 시간은 비워둘 수 있어요</p>
          </div>
        </div>
      )}
      <div className="flex items-center gap-2" role="radiogroup" aria-label="색상">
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
          캘린더에 고정
          <span className="block text-xs text-muted-foreground">날짜 칸에 제목을 바로 표시해요</span>
        </span>
        <input type="checkbox" className="size-4 accent-primary" {...register('pinned')} />
      </label>
      <Textarea placeholder="메모" aria-label="메모" {...register('memo')} />
      <FieldError message={errors.memo?.message} />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>
          취소
        </Button>
        <Button type="submit" disabled={isSaving}>
          {event ? '저장' : '추가'}
        </Button>
      </div>
    </form>
  )
}

export const EventDialog = ({ open, onOpenChange, ...formProps }: EventDialogProps) => (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent>
      <DialogTitle className="mb-3">{formProps.event ? '일정 수정' : '일정 추가'}</DialogTitle>
      <DialogDescription className="sr-only">일정 정보를 입력하세요</DialogDescription>
      <EventForm {...formProps} onCancel={() => onOpenChange(false)} />
    </DialogContent>
  </Dialog>
)
