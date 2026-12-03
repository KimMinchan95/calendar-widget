import { getTexts, type Language } from '@/i18n'

export const WEEKDAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'] as const

export type { Language }

const pad = (value: number) => String(value).padStart(2, '0')

export const toDateKey = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

export const toMonthKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}`

export const monthKeyOf = (dateKey: string) => dateKey.slice(0, 7)

export const parseDateKey = (dateKey: string) => {
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export const parseMonthKey = (monthKey: string) => {
  const [year, month] = monthKey.split('-').map(Number)
  return { year, month }
}

/** 달력으로 이동할 수 있는 가장 이른 연도와 가장 늦은 연도 */
export const MIN_YEAR = 1900
export const MAX_YEAR = 2100
export const MIN_MONTH_KEY = `${MIN_YEAR}-01`
export const MAX_MONTH_KEY = `${MAX_YEAR}-12`

/** YYYY-MM 문자열은 사전순 비교가 날짜순과 같다. */
export const isMonthKeyInRange = (monthKey: string) =>
  monthKey >= MIN_MONTH_KEY && monthKey <= MAX_MONTH_KEY

export const clampMonthKey = (monthKey: string) => {
  if (monthKey < MIN_MONTH_KEY) return MIN_MONTH_KEY
  if (monthKey > MAX_MONTH_KEY) return MAX_MONTH_KEY
  return monthKey
}

export const shiftMonth = (monthKey: string, delta: number) => {
  const { year, month } = parseMonthKey(monthKey)
  return toMonthKey(new Date(year, month - 1 + delta, 1))
}

export const getMonthGrid = (monthKey: string) => {
  const { year, month } = parseMonthKey(monthKey)
  const first = new Date(year, month - 1, 1)
  const start = new Date(year, month - 1, 1 - first.getDay())
  return Array.from({ length: 42 }, (_, index) =>
    toDateKey(new Date(start.getFullYear(), start.getMonth(), start.getDate() + index)),
  )
}

export const formatMonthTitle = (monthKey: string, language: Language = 'ko') => {
  const { year, month } = parseMonthKey(monthKey)
  return language === 'en'
    ? `${getTexts(language).monthsFull[month - 1]} ${year}`
    : `${year}년 ${month}월`
}

export const formatDateLabel = (dateKey: string, language: Language = 'ko') => {
  const date = parseDateKey(dateKey)
  const texts = getTexts(language)
  if (language === 'en') {
    return `${texts.monthsShort[date.getMonth()]} ${date.getDate()} (${texts.weekdays[date.getDay()]})`
  }
  return `${date.getMonth() + 1}월 ${date.getDate()}일 (${texts.weekdays[date.getDay()]})`
}

/** dateKey에 days를 더한 dateKey를 돌려준다. */
export const addDays = (dateKey: string, days: number) => {
  const date = parseDateKey(dateKey)
  return toDateKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() + days))
}

/** 시작일부터 종료일까지(양쪽 포함)의 모든 dateKey. 잘못된 범위면 빈 배열이다. */
export const eachDateInRange = (startKey: string, endKey: string) => {
  if (endKey < startKey) return []
  const keys: string[] = []
  for (let key = startKey; key <= endKey; key = addDays(key, 1)) keys.push(key)
  return keys
}

/** 시작일부터 종료일까지 걸치는 모든 monthKey(중복 없음, 오름차순). */
export const monthsInRange = (startKey: string, endKey: string) => {
  const keys: string[] = []
  for (const dateKey of eachDateInRange(startKey, endKey)) {
    const monthKey = monthKeyOf(dateKey)
    if (keys[keys.length - 1] !== monthKey) keys.push(monthKey)
  }
  return keys
}

/** 시작일부터 종료일까지의 일수(양쪽 포함)를 돌려준다. */
export const rangeDayCount = (startKey: string, endKey: string) => eachDateInRange(startKey, endKey).length

/** fromKey에서 toKey까지의 일수 차이(toKey - fromKey) */
export const diffDays = (fromKey: string, toKey: string) =>
  Math.round((Date.parse(`${toKey}T00:00:00Z`) - Date.parse(`${fromKey}T00:00:00Z`)) / 86_400_000)

/** 날짜+시간에 분을 더한 날짜와 시간을 돌려준다. 자정을 넘기면 날짜도 함께 옮겨간다. */
export const addMinutesToDateTime = (dateKey: string, time: string, minutes: number) => {
  const [hour, minute] = time.split(':').map(Number)
  const date = parseDateKey(dateKey)
  const shifted = new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, minute + minutes)
  return { date: toDateKey(shifted), time: `${pad(shifted.getHours())}:${pad(shifted.getMinutes())}` }
}

/** 시작 날짜+시간에서 종료 날짜+시간까지의 분 단위 간격. 계산할 수 없으면 null이다. */
export const durationMinutesBetween = (
  startDate: string,
  startTime: string,
  endDate: string,
  endTime: string,
) => {
  if (!startTime || !endTime) return null
  const toUtc = (dateKey: string, time: string) => {
    const [year, month, day] = dateKey.split('-').map(Number)
    const [hour, minute] = time.split(':').map(Number)
    return Date.UTC(year, month - 1, day, hour, minute)
  }
  const minutes = (toUtc(endDate, endTime) - toUtc(startDate, startTime)) / 60_000
  return Number.isFinite(minutes) ? minutes : null
}
