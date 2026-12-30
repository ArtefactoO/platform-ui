import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { Check, CircleAlert, Copy } from './icons'
import { copyText } from './clipboard'
import { cn } from './cn'
import { Button } from './button'
import { IconButton } from './icon-button'

export interface CopyButtonProps {
  value: string
  label?: string
  successLabel?: string
  errorLabel?: string
  resetDelay?: number
  className?: string
  disabled?: boolean
  tabIndex?: number
  onCopied?: () => void
  onCopyError?: (error: unknown) => void
  /** 24px action for dense table cells; regular copy surfaces stay 32px. */
  compact?: boolean
  children?: ReactNode
  variant?: 'ghost' | 'outline'
}

type CopyState = 'idle' | 'copied' | 'error'

export function CopyButton({
  value,
  label,
  successLabel,
  errorLabel,
  resetDelay = 1_500,
  className,
  disabled = false,
  tabIndex,
  onCopied,
  onCopyError,
  compact = false,
  children,
  variant = 'ghost',
}: CopyButtonProps) {
  const { t } = useUIStrings()
  const [state, setState] = useState<CopyState>('idle')
  const timerRef = useRef<number | null>(null)

  const resetLater = () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => setState('idle'), resetDelay)
  }

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    },
    [],
  )

  const copy = async () => {
    try {
      await copyText(value)
      setState('copied')
      onCopied?.()
    } catch (error: unknown) {
      setState('error')
      onCopyError?.(error)
    } finally {
      resetLater()
    }
  }

  const copied = state === 'copied'
  const currentLabel = copied
    ? successLabel ?? t('copied')
    : state === 'error' ? errorLabel ?? t('copyFailed') : label ?? t('copy')
  const onClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    void copy()
  }
  const glyphSize = compact && children == null ? 'size-3.5' : 'size-4'
  const failed = children != null && state === 'error'
  const glyph = (
    <span className={cn('ui-copy-glyph', copied && children != null && 'text-ok', failed && 'text-danger')} data-copied={copied || undefined}>
      {failed ? <CircleAlert className={glyphSize} aria-hidden="true" /> : <>
        <Copy className={cn('ui-copy-idle', glyphSize)} aria-hidden="true" />
        <Check className={cn('ui-copy-success', glyphSize)} aria-hidden="true" />
      </>}
    </span>
  )
  const buttonProps = { 'data-slot': 'copy-button', disabled, tabIndex, onClick, className: 'ui-copy-button' }
  return (
    <span className={cn('relative inline-flex', className)}>
      {children == null
        ? <IconButton {...buttonProps} label={currentLabel} success={copied} compact={compact} icon={glyph} />
        : <Button {...buttonProps} size="sm" variant={variant} aria-label={label}>{glyph}{children}</Button>}
      <span className="sr-only" role="status" aria-live="polite">
        {state === 'idle' ? '' : currentLabel}
      </span>
    </span>
  )
}
