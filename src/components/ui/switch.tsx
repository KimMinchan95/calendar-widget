import { cn } from '@/lib/utils'

interface SwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
}

export const Switch = ({ checked, onChange, label }: SwitchProps) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={() => onChange(!checked)}
    className={cn(
      'relative h-5 w-9 shrink-0 rounded-full transition-colors duration-150 active:scale-95',
      checked ? 'bg-primary' : 'bg-muted-foreground/40',
    )}
  >
    <span
      className={cn(
        'absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow transition-transform duration-150',
        checked && 'translate-x-4',
      )}
    />
  </button>
)
