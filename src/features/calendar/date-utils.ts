export const WEEKDAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'] as const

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

export const formatMonthTitle = (monthKey: string) => {
  const { year, month } = parseMonthKey(monthKey)
  return `${year}년 ${month}월`
}

export const formatDateLabel = (dateKey: string) => {
  const date = parseDateKey(dateKey)
  return `${date.getMonth() + 1}월 ${date.getDate()}일 (${WEEKDAY_LABELS[date.getDay()]})`
}
