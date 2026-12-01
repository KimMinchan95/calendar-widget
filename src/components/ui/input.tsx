import type { InputHTMLAttributes, Ref, TextareaHTMLAttributes } from 'react'

import { cn } from '@/lib/utils'

const fieldClassName =
  'w-full rounded-lg border bg-transparent px-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/30 select-text'

export const Input = ({
  className,
  ref,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) => (
  <input ref={ref} className={cn(fieldClassName, 'h-9', className)} {...props} />
)

export const Textarea = ({
  className,
  ref,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { ref?: Ref<HTMLTextAreaElement> }) => (
  <textarea ref={ref} className={cn(fieldClassName, 'min-h-16 resize-none py-2', className)} {...props} />
)
