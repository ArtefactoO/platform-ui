import { Button, type ButtonRootProps } from '@heroui/react/button'
import { forwardRef } from 'react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from './cn'
import { Tooltip } from './tooltip'

export type IconButtonTone = 'ghost' | 'outline' | 'danger'

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'onBlur' | 'onFocus' | 'value'> {
  onBlur?: ButtonRootProps['onBlur']
  onFocus?: ButtonRootProps['onFocus']
  value?: string
  label: string
  icon: ReactNode
  /** Short visible label when the accessible name includes the action target. */
  tooltipLabel?: string
  /** Дополнительная диагностика после канонического имени действия. */
  tooltipDetails?: string
  tone?: IconButtonTone
  busy?: boolean
  success?: boolean
  /** 24px action for dense inline/table contexts. */
  compact?: boolean
}

const TONES: Record<IconButtonTone, string> = {
  ghost: 'border-transparent text-muted hover:bg-panel2 hover:text-text',
  outline: 'border-control bg-transparent text-text hover:border-control-hover hover:bg-panel2 focus-visible:border-accent',
  danger: 'border-danger/40 bg-danger-soft text-danger hover:border-danger/70',
}

/** Standard 32px icon-only action with tooltip and tactile feedback. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  {
    label,
    icon,
    tooltipLabel = label,
    tooltipDetails,
    tone = 'ghost',
    busy = false,
    success = false,
    compact = false,
    disabled,
    className,
    type,
    onClick,
    ...rest
  },
  ref,
) {
  const isDisabled = disabled === true || busy
  return (
    <Tooltip
      content={tooltipDetails === undefined ? tooltipLabel : `${tooltipLabel}: ${tooltipDetails}`}
      disabledTarget={isDisabled}
    >
      <Button
        isIconOnly
        variant="ghost"
        size="sm"
        ref={ref}
        type={type ?? 'button'}
        aria-label={label}
        render={props => <button {...props} aria-busy={busy || undefined} />}
        isDisabled={isDisabled}
        data-success={success || undefined}
        className={cn(
          'ui-touch-target ui-control-feedback ui-icon-button relative inline-grid shrink-0 place-items-center overflow-hidden border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-55',
          compact ? 'size-6 rounded' : 'size-8 rounded-md',
          TONES[tone],
          success && 'border-accent bg-accent text-accent-ink',
          className,
        )}
        {...rest}
        onClick={onClick as ButtonRootProps['onClick']}
      >
        {icon}
      </Button>
    </Tooltip>
  )
})
