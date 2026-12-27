import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentPropsWithoutRef } from 'react'
import { cn } from './cn'

const badge = cva(
  'inline-flex min-w-0 max-w-full items-center gap-1.5 rounded px-2 py-0.5 text-xs font-medium [overflow-wrap:anywhere]',
  {
    variants: {
      tone: {
        neutral: 'bg-unmg-soft text-unmg',
        success: 'bg-ok-soft text-ok',
        warning: 'bg-warn-soft text-warn',
        danger: 'bg-danger-soft text-danger',
        info: 'bg-accent-soft text-accent-text',
      },
    },
    defaultVariants: { tone: 'neutral' },
  },
)

export type StatusTone = NonNullable<VariantProps<typeof badge>['tone']>
export interface StatusBadgeProps extends ComponentPropsWithoutRef<'span'> {
  tone?: StatusTone
  /** Machine status, independent of the localized text. */
  status?: string
  pulse?: boolean
}

export function StatusBadge({ children, className, tone, status, pulse = false, ...props }: StatusBadgeProps) {
  const state = status ?? children
  const pulsing = pulse && (state === 'live' || state === 'firing' || state === 'running')
  return (
    <span className={cn(badge({ tone }), className)} {...props}>
      <span aria-hidden="true" className={cn('size-1.5 shrink-0 rounded-full bg-current', pulsing && 'ui-status-pulse')} />
      {children}
    </span>
  )
}
