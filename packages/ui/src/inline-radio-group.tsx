import { useRef, type ReactNode } from 'react'
import { RadioGroup } from 'radix-ui'
import { cn } from './cn'

export function InlineRadioGroup<T extends string>({
  label,
  value,
  onValueChange,
  items,
  compact = false,
  wrapLabels = false,
  className,
}: {
  label: string
  value: T
  onValueChange: (next: T, origin: MouseEvent | HTMLElement | null) => void
  items: readonly { value: T; label: ReactNode; ariaLabel?: string; icon?: ReactNode }[]
  compact?: boolean
  wrapLabels?: boolean
  className?: string
}) {
  const activation = useRef<MouseEvent | HTMLElement | null>(null)
  return (
    <RadioGroup.Root
      aria-label={label}
      value={value}
      onValueChange={(next) => {
        const origin = activation.current
        activation.current = null
        onValueChange(next as T, origin)
      }}
      className={cn('grid auto-cols-fr grid-flow-col gap-0.5 rounded-md bg-bg p-0.5', className)}
    >
      {items.map((item) => (
        <RadioGroup.Item
          key={item.value}
          value={item.value}
          onClick={event => {
            activation.current = event.detail ? event.nativeEvent : event.currentTarget
          }}
          aria-label={item.ariaLabel}
          className={cn(
            'ui-touch-target ui-control-feedback inline-flex min-w-0 items-center justify-center gap-1 rounded border border-transparent px-1.5 font-medium text-muted hover:bg-hover hover:text-text focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus data-[state=checked]:border-line data-[state=checked]:bg-panel data-[state=checked]:font-semibold data-[state=checked]:text-text [html[data-theme=dark]_&]:data-[state=checked]:bg-panel2',
            compact ? 'min-h-6 py-0.5 text-[11px]' : 'min-h-7 py-1 text-xs',
          )}
        >
          {item.icon}
          <span className={wrapLabels ? 'min-w-0 [overflow-wrap:anywhere]' : 'truncate'}>{item.label}</span>
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  )
}
