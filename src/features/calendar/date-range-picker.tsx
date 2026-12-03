import { useState, type ReactNode } from 'react'
import { Popover as PopoverPrimitive } from 'radix-ui'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { useLanguage, useTexts } from '@/i18n'
import { cn } from '@/lib/utils'

import { formatMonthTitle, getMonthGrid, monthKeyOf, shiftMonth, toDateKey } from './date-utils'
import { getHoliday } from './holidays'

type PickTarget = 'start' | 'end'

interface DateRangeFieldsProps {
  startDate: string
  endDate: string
  onChange: (startDate: string, endDate: string) => void
  /** 시작 행 오른쪽에 붙일 시간 선택 등 */
  startSlot?: ReactNode
  /** 종료 행 오른쪽에 붙일 시간 선택 등 */
  endSlot?: ReactNode
}

/**
 * 시작일·종료일을 한 달력에서 차례로 고르는 기간 선택기.
 * 시작일 칸을 누르면 그날부터, 이어서 종료일을 누르면 그날까지가 범위로 잡히고
 * 선택 중인 범위가 달력에 색으로 표시되어 며칠부터 며칠인지 눈으로 확인할 수 있다.
 */
export const DateRangeFields = ({
  startDate,
  endDate,
  onChange,
  startSlot,
  endSlot,
}: DateRangeFieldsProps) => {
  const texts = useTexts()
  const language = useLanguage()
  const [isOpen, setIsOpen] = useState(false)
  const [pickTarget, setPickTarget] = useState<PickTarget>('start')
  const [viewMonth, setViewMonth] = useState(() => monthKeyOf(startDate))

  const openPicker = (target: PickTarget) => {
    setPickTarget(target)
    setViewMonth(monthKeyOf(target === 'start' ? startDate : endDate))
    setIsOpen(true)
  }

  const pickDate = (dateKey: string) => {
    if (pickTarget === 'start') {
      // 시작일을 고르면 종료일도 일단 같은 날로 두고, 이어서 종료일을 고르게 한다.
      onChange(dateKey, dateKey)
      setPickTarget('end')
      return
    }
    if (dateKey < startDate) {
      // 종료일 차례에 시작일보다 앞을 누르면 그날을 새 시작일로 삼는다.
      onChange(dateKey, dateKey)
      return
    }
    onChange(startDate, dateKey)
    setIsOpen(false)
  }

  const days = getMonthGrid(viewMonth)
  const todayKey = toDateKey(new Date())

  const fieldButton = (target: PickTarget, value: string) => (
    <button
      type="button"
      aria-label={target === 'start' ? texts.startDate : texts.endDate}
      onClick={() => openPicker(target)}
      className={cn(
        'flex h-9 min-w-0 flex-1 items-center gap-1.5 rounded-lg border bg-transparent px-2 text-left text-sm outline-none transition-colors focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/30',
        isOpen && pickTarget === target && 'border-primary ring-2 ring-primary/30',
      )}
    >
      <CalendarDays className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="truncate">{value}</span>
    </button>
  )

  return (
    <PopoverPrimitive.Root open={isOpen} onOpenChange={setIsOpen}>
      <PopoverPrimitive.Anchor asChild>
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <span className="w-8 shrink-0 text-sm">{texts.start}</span>
            {fieldButton('start', startDate)}
            {startSlot}
          </div>
          <div className="flex items-center gap-2">
            <span className="w-8 shrink-0 text-sm">{texts.end}</span>
            {fieldButton('end', endDate)}
            {endSlot}
          </div>
        </div>
      </PopoverPrimitive.Anchor>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={6}
          collisionPadding={8}
          onOpenAutoFocus={(event) => event.preventDefault()}
          className="z-[60] w-72 rounded-2xl border bg-popover p-3 text-popover-foreground shadow-xl outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          <div className="flex items-center justify-between pb-2">
            <Button
              size="icon"
              variant="ghost"
              aria-label={texts.previousMonth}
              onClick={() => setViewMonth((month) => shiftMonth(month, -1))}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <span className="text-sm font-semibold">{formatMonthTitle(viewMonth, language)}</span>
            <Button
              size="icon"
              variant="ghost"
              aria-label={texts.nextMonth}
              onClick={() => setViewMonth((month) => shiftMonth(month, 1))}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
          <p className="pb-1 text-center text-[11px] text-muted-foreground">
            {pickTarget === 'start' ? texts.startDate : texts.endDate}
            {': '}
            {pickTarget === 'start' ? startDate : endDate}
          </p>
          <div className="grid grid-cols-7 pb-1">
            {texts.weekdays.map((label, index) => (
              <div
                key={label}
                className={cn(
                  'text-center text-[11px] font-medium',
                  index === 0
                    ? 'text-red-500'
                    : index === 6
                      ? 'text-blue-500'
                      : 'text-muted-foreground',
                )}
              >
                {label}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {days.map((dateKey, index) => {
              const isInRange = dateKey >= startDate && dateKey <= endDate
              const isRangeStart = dateKey === startDate
              const isRangeEnd = dateKey === endDate
              const isCurrentMonth = monthKeyOf(dateKey) === viewMonth
              const holiday = getHoliday(dateKey)
              const column = index % 7
              return (
                <button
                  key={dateKey}
                  type="button"
                  aria-label={dateKey}
                  aria-pressed={isRangeStart || isRangeEnd}
                  onClick={() => pickDate(dateKey)}
                  className={cn(
                    'flex h-8 items-center justify-center text-xs transition-colors duration-100',
                    isInRange && 'bg-primary/15',
                    (isRangeStart || column === 0) && 'rounded-l-lg',
                    (isRangeEnd || column === 6) && 'rounded-r-lg',
                    !isCurrentMonth && 'opacity-35',
                    holiday && 'font-medium text-red-500',
                    column === 0 && !holiday && 'text-red-500',
                    column === 6 && !holiday && 'text-blue-500',
                    (isRangeStart || isRangeEnd) &&
                      'rounded-lg bg-primary font-semibold text-primary-foreground',
                    dateKey === todayKey &&
                      !isRangeStart &&
                      !isRangeEnd &&
                      'ring-1 ring-inset ring-primary/60',
                  )}
                >
                  {Number(dateKey.slice(8))}
                </button>
              )
            })}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}
