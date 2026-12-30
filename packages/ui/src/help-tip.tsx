import { useRef, type ReactNode } from 'react'
import { cn } from './cn'
import { CircleHelp } from './icons'
import { Popover } from './popover'

export interface HelpTipProps {
  label: string
  children: ReactNode
  align?: 'start' | 'center' | 'end'
  side?: 'top' | 'right' | 'bottom' | 'left'
  className?: string
  contentClassName?: string
}

export function HelpTip({ label, children, align, side, className, contentClassName }: HelpTipProps) {
  const trigger = useRef<HTMLButtonElement>(null)
  return (
    <Popover label={label} align={align} side={side}
      className={cn('max-w-[min(320px,var(--radix-popover-content-available-width))] [overflow-wrap:anywhere]', contentClassName)}
      onCloseAutoFocus={event => {
        event.preventDefault()
        trigger.current?.focus({ preventScroll: true })
      }}
      trigger={<button ref={trigger} type="button" aria-label={label}
        className={cn('ui-touch-target inline-grid size-6 shrink-0 place-items-center rounded text-muted hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus', className)}>
        <CircleHelp className="size-4" aria-hidden="true" />
      </button>}>
      {children}
    </Popover>
  )
}
