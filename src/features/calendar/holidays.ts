import { addDays } from './date-utils'

/**
 * 한국 공휴일 데이터.
 * 양력 고정 공휴일은 연도만으로 만들 수 있지만, 설·추석·부처님오신날은 음력이라
 * 연도별 날짜와 대체공휴일을 표로 넣어둔다(2025~2030). 표가 없는 해는 고정 공휴일만 표시된다.
 */
interface LunarYear {
  year: number
  /** 설날 당일 */
  seollal: string
  /** 추석 당일 */
  chuseok: string
  /** 부처님오신날 */
  buddha: string
  /** 대체공휴일 날짜들 */
  substitutes: string[]
}

const LUNAR_YEARS: LunarYear[] = [
  { year: 2025, seollal: '2025-01-29', chuseok: '2025-10-06', buddha: '2025-05-05', substitutes: ['2025-03-03', '2025-05-06', '2025-10-08'] },
  { year: 2026, seollal: '2026-02-17', chuseok: '2026-09-25', buddha: '2026-05-24', substitutes: ['2026-03-02', '2026-08-17', '2026-10-05'] },
  { year: 2027, seollal: '2027-02-07', chuseok: '2027-09-15', buddha: '2027-05-13', substitutes: ['2027-02-09', '2027-08-16', '2027-10-04', '2027-10-11'] },
  { year: 2028, seollal: '2028-01-27', chuseok: '2028-10-03', buddha: '2028-05-02', substitutes: ['2028-10-05'] },
  { year: 2029, seollal: '2029-02-13', chuseok: '2029-09-22', buddha: '2029-05-20', substitutes: ['2029-05-07', '2029-09-24'] },
  { year: 2030, seollal: '2030-02-03', chuseok: '2030-09-12', buddha: '2030-05-09', substitutes: ['2030-02-05', '2030-05-06'] },
]

const FIXED_HOLIDAYS: [string, string][] = [
  ['01-01', '신정'],
  ['03-01', '삼일절'],
  ['05-05', '어린이날'],
  ['06-06', '현충일'],
  ['08-15', '광복절'],
  ['10-03', '개천절'],
  ['10-09', '한글날'],
  ['12-25', '성탄절'],
]

const buildHolidays = () => {
  const holidays = new Map<string, string>()
  const add = (dateKey: string, name: string) => {
    const existing = holidays.get(dateKey)
    holidays.set(dateKey, existing ? `${existing}·${name}` : name)
  }
  LUNAR_YEARS.forEach(({ year, seollal, chuseok, buddha, substitutes }) => {
    FIXED_HOLIDAYS.forEach(([monthDay, name]) => add(`${year}-${monthDay}`, name))
    add(addDays(seollal, -1), '설 연휴')
    add(seollal, '설날')
    add(addDays(seollal, 1), '설 연휴')
    add(addDays(chuseok, -1), '추석 연휴')
    add(chuseok, '추석')
    add(addDays(chuseok, 1), '추석 연휴')
    add(buddha, '부처님오신날')
    substitutes.forEach((dateKey) => add(dateKey, '대체공휴일'))
  })
  return holidays
}

const HOLIDAYS = buildHolidays()

/** 해당 날짜의 공휴일 이름. 공휴일이 아니면 undefined */
export const getHoliday = (dateKey: string) => {
  const fromTable = HOLIDAYS.get(dateKey)
  if (fromTable) return fromTable
  // 표가 없는 해라도 양력 고정 공휴일은 표시한다.
  return FIXED_HOLIDAYS.find(([monthDay]) => monthDay === dateKey.slice(5))?.[1]
}

export const isHoliday = (dateKey: string) => getHoliday(dateKey) !== undefined
