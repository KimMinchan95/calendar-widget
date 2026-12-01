import { create } from 'zustand'

import { monthKeyOf, shiftMonth, toDateKey, toMonthKey } from './date-utils'

interface CalendarState {
  viewMonth: string
  selectedDate: string
  moveMonth: (delta: number) => void
  selectDate: (dateKey: string) => void
  goToday: () => void
}

const today = () => new Date()

export const useCalendarStore = create<CalendarState>((set) => ({
  viewMonth: toMonthKey(today()),
  selectedDate: toDateKey(today()),
  moveMonth: (delta) => set((state) => ({ viewMonth: shiftMonth(state.viewMonth, delta) })),
  selectDate: (dateKey) => set({ selectedDate: dateKey, viewMonth: monthKeyOf(dateKey) }),
  goToday: () => set({ selectedDate: toDateKey(today()), viewMonth: toMonthKey(today()) }),
}))
