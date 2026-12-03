import { useState } from 'react'
import { Popover as PopoverPrimitive } from 'radix-ui'
import { ChevronLeft, ChevronRight } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { useLanguage, useTexts } from '@/i18n'
import { cn } from '@/lib/utils'

import {
  MAX_YEAR,
  MIN_YEAR,
  formatMonthTitle,
  isMonthKeyInRange,
  parseMonthKey,
  toMonthKey,
} from './date-utils'

interface MonthPickerProps {
  /** 현재 보고 있는 달 (YYYY-MM) */
  monthKey: string
  onSelect: (monthKey: string) => void
}

const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1)

const isValidYear = (year: number) => Number.isInteger(year) && year >= MIN_YEAR && year <= MAX_YEAR

/**
 * 제목을 눌러 연도와 월을 바로 고르는 팝오버.
 * 연도는 화살표 또는 직접 입력으로 바꾸고, 월은 한 번에 선택한다.
 */
export const MonthPicker = ({ monthKey, onSelect }: MonthPickerProps) => {
  const language = useLanguage()
  const texts = useTexts()
  const { year: viewYear, month: viewMonth } = parseMonthKey(monthKey)
  const [isOpen, setIsOpen] = useState(false)
  const [yearText, setYearText] = useState(String(viewYear))

  const pickerYear = Number(yearText)
  const hasValidYear = isValidYear(pickerYear)
  const todayMonthKey = toMonthKey(new Date())

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) setYearText(String(viewYear))
    setIsOpen(nextOpen)
  }

  const shiftYear = (delta: number) => {
    const base = hasValidYear ? pickerYear : viewYear
    setYearText(String(Math.min(MAX_YEAR, Math.max(MIN_YEAR, base + delta))))
  }

  const selectMonth = (month: number) => {
    if (!hasValidYear) return
    onSelect(`${pickerYear}-${String(month).padStart(2, '0')}`)
    setIsOpen(false)
  }

  const selectToday = () => {
    onSelect(todayMonthKey)
    setIsOpen(false)
  }

  return (
    <PopoverPrimitive.Root open={isOpen} onOpenChange={handleOpenChange}>
      <PopoverPrimitive.Trigger
        aria-label={texts.selectYearMonth}
        className="min-w-24 rounded-lg px-2 py-1 text-center text-base font-semibold transition-colors duration-150 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-primary/50 active:scale-95"
      >
        {formatMonthTitle(monthKey, language)}
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={6}
          collisionPadding={8}
          className="z-50 w-64 rounded-2xl border bg-popover p-3 shadow-xl outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          <div className="flex items-center justify-between pb-2">
            <Button size="icon" variant="ghost" aria-label={texts.previousYear} onClick={() => shiftYear(-1)}>
              <ChevronLeft className="size-4" />
            </Button>
            <label className="flex items-center gap-1 text-sm font-semibold">
              <input
                type="number"
                inputMode="numeric"
                min={MIN_YEAR}
                max={MAX_YEAR}
                value={yearText}
                aria-label={texts.year}
                aria-invalid={!hasValidYear}
                onChange={(event) => setYearText(event.target.value)}
                className={cn(
                  'w-16 [appearance:textfield] rounded-md border bg-transparent px-1 py-0.5 text-center outline-none focus-visible:ring-2 focus-visible:ring-primary/50 [&::-webkit-inner-spin-button]:appearance-none',
                  !hasValidYear && 'border-destructive',
                )}
              />
              {texts.yearSuffix}
            </label>
            <Button size="icon" variant="ghost" aria-label={texts.nextYear} onClick={() => shiftYear(1)}>
              <ChevronRight className="size-4" />
            </Button>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {MONTHS.map((month) => {
              const candidateKey = `${hasValidYear ? pickerYear : viewYear}-${String(month).padStart(2, '0')}`
              const isViewing = hasValidYear && pickerYear === viewYear && month === viewMonth
              const isThisMonth = candidateKey === todayMonthKey
              const isSelectable = hasValidYear && isMonthKeyInRange(candidateKey)

              return (
                <button
                  key={month}
                  type="button"
                  disabled={!isSelectable}
                  aria-pressed={isViewing}
                  onClick={() => selectMonth(month)}
                  className={cn(
                    'h-9 rounded-lg text-sm transition-colors duration-150 hover:bg-accent active:scale-95 disabled:pointer-events-none disabled:opacity-40',
                    isThisMonth && 'ring-1 ring-primary/60',
                    isViewing && 'bg-primary text-primary-foreground hover:bg-primary hover:opacity-90',
                  )}
                >
                  {texts.monthsShort[month - 1]}
                </button>
              )
            })}
          </div>
          <Button size="sm" variant="outline" className="mt-2 w-full" onClick={selectToday}>
            {texts.goToThisMonth}
          </Button>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}
