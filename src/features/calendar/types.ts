import { z } from 'zod'

export const EVENT_COLORS = ['blue', 'red', 'green', 'amber', 'violet', 'pink'] as const

/** 하루에 캘린더 칸에 고정할 수 있는 일정 개수 */
export const MAX_PINNED_EVENTS_PER_DATE = 4

/** 기간 일정으로 잡을 수 있는 최대 일수(양쪽 날짜 포함) */
export const MAX_EVENT_RANGE_DAYS = 366

export type EventColor = (typeof EVENT_COLORS)[number]

export const REPEAT_FREQUENCIES = ['weekly', 'monthly', 'yearly'] as const
export type RepeatFrequency = (typeof REPEAT_FREQUENCIES)[number]

/** 반복 규칙. until이 없으면 무기한 반복된다. */
export interface RepeatRule {
  frequency: RepeatFrequency
  /** 마지막으로 반복되는 날짜(YYYY-MM-DD). 이 날짜에 시작하는 일정까지 포함한다. */
  until?: string
}

const timeSchema = z.string().regex(/^(\d{2}:\d{2})?$/, '시간 형식이 올바르지 않아요')

export const eventFormSchema = z
  .object({
    title: z.string().trim().min(1, '제목을 입력해주세요').max(100, '100자 이내로 입력해주세요'),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '날짜를 선택해주세요'),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '종료일을 선택해주세요'),
    startTime: timeSchema,
    endTime: timeSchema,
    color: z.enum(EVENT_COLORS),
    // 이모지는 조합 문자(❤️·가족 등) 때문에 코드 유닛이 길어질 수 있어 여유를 둔다.
    emoji: z.string().max(16),
    memo: z.string().max(1000, '1000자 이내로 입력해주세요'),
    pinned: z.boolean(),
    dday: z.boolean(),
    /** 알림 시점(분 전). -1이면 알림 없음 */
    reminderMinutes: z.number(),
    allDay: z.boolean(),
    repeatFrequency: z.enum(['none', ...REPEAT_FREQUENCIES]),
    repeatUntil: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, '반복 종료일 형식이 올바르지 않아요'),
  })
  .refine((value) => value.allDay || !!value.startTime, {
    message: '시작 시간을 입력해주세요',
    path: ['startTime'],
  })
  .refine((value) => !value.endTime || !!value.startTime, {
    message: '시작 시간을 먼저 입력해주세요',
    path: ['endTime'],
  })
  // 여러 날에 걸친 일정은 종료 시간이 시작 시간보다 빨라도(종료일이 뒤면) 유효하므로 날짜와 함께 비교한다.
  .refine(
    (value) =>
      !value.endTime ||
      !value.startTime ||
      `${value.endDate}T${value.endTime}` >= `${value.date}T${value.startTime}`,
    { message: '종료가 시작보다 빨라요', path: ['endTime'] },
  )
  .refine((value) => value.endDate >= value.date, {
    message: '종료일이 시작일보다 빨라요',
    path: ['endDate'],
  })
  .refine(
    (value) => {
      // YYYY-MM-DD 문자열 차이를 일수로 환산한다(UTC 기준이라 서머타임 영향을 받지 않는다).
      const start = Date.parse(`${value.date}T00:00:00Z`)
      const end = Date.parse(`${value.endDate}T00:00:00Z`)
      return Number.isNaN(start) || Number.isNaN(end) || end - start < MAX_EVENT_RANGE_DAYS * 86_400_000
    },
    { message: `기간은 ${MAX_EVENT_RANGE_DAYS}일까지만 잡을 수 있어요`, path: ['endDate'] },
  )
  .refine((value) => value.repeatFrequency === 'none' || !value.repeatUntil || value.repeatUntil >= value.date, {
    message: '반복 종료일이 시작일보다 빨라요',
    path: ['repeatUntil'],
  })

export type EventFormValues = z.infer<typeof eventFormSchema>

export interface CalendarEvent {
  id: string
  title: string
  /** 제목 앞에 붙여 보여줄 이모지(선택). 없으면 표시하지 않는다. */
  emoji?: string
  /** 시작일(YYYY-MM-DD) */
  date: string
  /** 종료일(YYYY-MM-DD, 이 날까지 포함). 없거나 시작일과 같으면 하루 일정이다. */
  endDate?: string
  startTime?: string
  endTime?: string
  color: EventColor
  memo?: string
  /** true이면 월 캘린더의 날짜 칸에 제목을 바로 표시한다. */
  pinned?: boolean
  /** true이면 목록에서 오늘 기준 D-day를 함께 표시한다. */
  dday?: boolean
  /** 시작 몇 분 전에 알림을 보낼지. 없으면 알림을 보내지 않는다. 종일 일정은 당일 오전 9시 기준 */
  reminderMinutes?: number
  /** 반복 일정이면 반복 규칙. date가 첫 일정(시리즈 시작)이다. */
  repeat?: RepeatRule
  /**
   * 화면 표시용으로 펼친 반복 회차일 때만 있는 시리즈 시작일.
   * 저장되지 않으며, 수정·삭제 시 시리즈 원본을 찾기 위해 쓴다.
   */
  seriesStartDate?: string
}

export interface MonthFile {
  events: CalendarEvent[]
}
