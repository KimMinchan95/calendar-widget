import { useState } from 'react'
import { Popover as PopoverPrimitive } from 'radix-ui'
import { Smile } from 'lucide-react'

import { Input } from '@/components/ui/input'
import { useTexts } from '@/i18n'
import { cn } from '@/lib/utils'

/** 자주 쓰는 이모지 모음. 목록에 없는 이모지는 직접 입력으로 넣을 수 있다. */
export const EVENT_EMOJIS = [
  '🎂', '🎉', '🎁', '⭐', '❤️', '🔥', '✅', '⚠️',
  '📌', '📅', '⏰', '💼', '💻', '📚', '✏️', '📝',
  '🏠', '✈️', '🏖️', '🚗', '🛒', '💰', '🍽️', '☕',
  '🍺', '💊', '🏥', '🏃', '⚽', '🎮', '🎬', '🎵',
  '🎤', '🏆', '🎓', '💡', '🔧', '🧹', '🐶', '🐱',
  '🌱', '📱', '🎧', '🚀', '🌙', '☀️', '🎄', '💤',
] as const

/** 입력값에서 첫 글자 덩어리(조합 이모지 포함)만 꺼낸다. */
const firstGrapheme = (text: string) => {
  if (!text) return ''
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    return [...segmenter.segment(text)][0]?.segment ?? ''
  }
  return [...text][0] ?? ''
}

interface EmojiPickerProps {
  value: string
  onChange: (emoji: string) => void
}

/**
 * 일정에 붙일 이모지를 고르는 작은 선택기.
 * 목록에서 고르거나, 입력 칸에 원하는 이모지를 직접 넣을 수 있다(Windows는 Win + .).
 */
export const EmojiPicker = ({ value, onChange }: EmojiPickerProps) => {
  const texts = useTexts()
  const [isOpen, setIsOpen] = useState(false)

  const pick = (emoji: string) => {
    onChange(emoji)
    setIsOpen(false)
  }

  return (
    <PopoverPrimitive.Root open={isOpen} onOpenChange={setIsOpen}>
      <PopoverPrimitive.Trigger asChild>
        <button
          type="button"
          aria-label={texts.emoji}
          title={texts.emoji}
          className={cn(
            'flex h-9 w-10 shrink-0 items-center justify-center rounded-lg border bg-transparent text-base outline-none transition-colors hover:bg-accent focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/30',
            isOpen && 'border-primary ring-2 ring-primary/30',
          )}
        >
          {value || <Smile className="size-4 text-muted-foreground" />}
        </button>
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={6}
          collisionPadding={8}
          onOpenAutoFocus={(event) => event.preventDefault()}
          className="z-[60] w-64 rounded-2xl border bg-popover p-3 text-popover-foreground shadow-xl outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          <div className="grid grid-cols-8 gap-0.5">
            {EVENT_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                aria-label={emoji}
                aria-pressed={value === emoji}
                onClick={() => pick(emoji)}
                className={cn(
                  'flex h-8 items-center justify-center rounded-lg text-lg transition-colors hover:bg-accent',
                  value === emoji && 'bg-primary/15 ring-1 ring-inset ring-primary/60',
                )}
              >
                {emoji}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 pt-2">
            <Input
              value={value}
              aria-label={texts.emoji}
              placeholder={texts.emojiCustomPlaceholder}
              onChange={(event) => onChange(firstGrapheme(event.target.value))}
              className="h-8 min-w-0 flex-1 text-center"
            />
            <button
              type="button"
              onClick={() => pick('')}
              className="h-8 shrink-0 rounded-lg px-2 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              {texts.noEmoji}
            </button>
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}
