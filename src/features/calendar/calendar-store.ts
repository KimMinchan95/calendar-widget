import { create } from 'zustand'

import { clampMonthKey, monthKeyOf, shiftMonth, toDateKey, toMonthKey } from './date-utils'

interface CalendarState {
  viewMonth: string
  selectedDate: string
  moveMonth: (delta: number) => void
  goToMonth: (monthKey: string) => void
  selectDate: (dateKey: string) => void
  goToday: () => void
}

const today = () => new Date()

export const useCalendarStore = create<CalendarState>((set) => ({
  viewMonth: toMonthKey(today()),
  selectedDate: toDateKey(today()),
  // 허용 범위를 넘는 달로는 이동하지 않는다.
  moveMonth: (delta) =>
    set((state) => ({ viewMonth: clampMonthKey(shiftMonth(state.viewMonth, delta)) })),
  // 먼 달로 점프해도 하단 일정 목록이 그 달 기준으로 보이도록 오늘(해당 달이면) 또는 1일을 선택한다.
  goToMonth: (requestedMonthKey) =>
    set(() => {
      const monthKey = clampMonthKey(requestedMonthKey)
      return {
        viewMonth: monthKey,
        selectedDate: monthKey === toMonthKey(today()) ? toDateKey(today()) : `${monthKey}-01`,
      }
    }),
  selectDate: (dateKey) => set({ selectedDate: dateKey, viewMonth: monthKeyOf(dateKey) }),
  goToday: () => set({ selectedDate: toDateKey(today()), viewMonth: toMonthKey(today()) }),
}))
