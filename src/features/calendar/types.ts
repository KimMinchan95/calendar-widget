import { z } from 'zod'

export const EVENT_COLORS = ['blue', 'red', 'green', 'amber', 'violet', 'pink'] as const

/** 하루에 캘린더 칸에 고정할 수 있는 일정 개수 */
export const MAX_PINNED_EVENTS_PER_DATE = 2

export type EventColor = (typeof EVENT_COLORS)[number]

const timeSchema = z.string().regex(/^(\d{2}:\d{2})?$/, '시간 형식이 올바르지 않아요')

export const eventFormSchema = z
  .object({
    title: z.string().trim().min(1, '제목을 입력해주세요').max(100, '100자 이내로 입력해주세요'),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '날짜를 선택해주세요'),
    startTime: timeSchema,
    endTime: timeSchema,
    color: z.enum(EVENT_COLORS),
    memo: z.string().max(1000, '1000자 이내로 입력해주세요'),
    pinned: z.boolean(),
    allDay: z.boolean(),
  })
  .refine((value) => value.allDay || !!value.startTime, {
    message: '시작 시간을 입력해주세요',
    path: ['startTime'],
  })
  .refine((value) => !value.endTime || !!value.startTime, {
    message: '시작 시간을 먼저 입력해주세요',
    path: ['endTime'],
  })
  .refine((value) => !value.endTime || value.endTime >= value.startTime, {
    message: '종료 시간이 시작 시간보다 빨라요',
    path: ['endTime'],
  })

export type EventFormValues = z.infer<typeof eventFormSchema>

export interface CalendarEvent {
  id: string
  title: string
  date: string
  startTime?: string
  endTime?: string
  color: EventColor
  memo?: string
  /** true이면 월 캘린더의 날짜 칸에 제목을 바로 표시한다. */
  pinned?: boolean
}

export interface MonthFile {
  events: CalendarEvent[]
}
