import { useId, type ReactNode } from 'react'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { cn } from './cn'
import type { StatusTone } from './status-badge'
import { statusFill } from './status-strip'

export interface ProgressBarProps {
  value?: number
  indeterminate?: boolean
  tone?: 'accent' | 'ok' | 'warn' | 'danger'
  size?: 'sm' | 'md'
  label?: ReactNode
  showValue?: boolean
  className?: string
}

const progressFill = { accent: 'bg-accent', ok: 'bg-ok', warn: 'bg-warn', danger: 'bg-danger' }
const trackHeight = { sm: 'h-1', md: 'h-2' }

export function ProgressBar({
  value = 0, indeterminate = false, tone = 'accent', size = 'md', label, showValue, className,
}: ProgressBarProps) {
  const id = useId()
  const { t, locale } = useUIStrings()
  const percent = Number.isNaN(value) ? 0 : Math.min(100, Math.max(value, 0))

  return (
    <div className={cn('min-w-0', className)}>
      {(label != null || (showValue && !indeterminate)) && (
        <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-2 text-xs text-muted">
          {label != null && <span id={id}>{label}</span>}
          {showValue && !indeterminate && (
            <span className="ml-auto tabular-nums" aria-hidden="true">
              {(percent / 100).toLocaleString(locale, { style: 'percent', maximumFractionDigits: 2 })}
            </span>
          )}
        </div>
      )}
      <div
        role="progressbar"
        aria-label={label == null ? t('progress') : undefined}
        aria-labelledby={label != null ? id : undefined}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={indeterminate ? undefined : percent}
        className={cn('overflow-hidden rounded-full bg-panel2', trackHeight[size])}
      >
        <div
          className={cn('h-full rounded-full', progressFill[tone], indeterminate ? 'ui-progress-wave' : 'transition-[width] duration-300 ui-motion-reduce:transition-none')}
          style={indeterminate ? undefined : { width: percent + '%' }}
        />
      </div>
    </div>
  )
}

export interface SegmentedMeterProps {
  segments: readonly { id: string; value: number; tone: StatusTone; label?: string }[]
  label?: string
  showLegend?: boolean
  size?: 'sm' | 'md'
  className?: string
}

export function SegmentedMeter({ segments, label, showLegend, size = 'md', className }: SegmentedMeterProps) {
  const { t, locale } = useUIStrings()
  const normalized = segments.map(segment => ({
    ...segment,
    value: Number.isFinite(segment.value) ? Math.max(0, segment.value) : 0,
  }))
  const scale = normalized.reduce((max, segment) => Math.max(max, segment.value), 0) || 1

  return (
    <div role="group" aria-label={label ?? t('distribution')} className={cn('min-w-0', className)}>
      <div aria-hidden="true" className={cn('flex gap-px overflow-hidden rounded-full bg-panel2', trackHeight[size])}>
        {normalized.filter(({ value }) => value > 0).map(({ id, tone, value }) => (
          <span key={id} className={statusFill[tone]} style={{ flex: value / scale + ' 1 0%' }} />
        ))}
      </div>
      {normalized.length > 0 && (
        <ul role="list" className={showLegend ? 'mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted' : 'sr-only'}>
          {normalized.map(({ id, label: name, tone, value }, index) => (
            <li key={id} className="inline-flex max-w-full items-center gap-1.5 [overflow-wrap:anywhere]">
              <span aria-hidden="true" className={cn('size-1.5 shrink-0 rounded-full', statusFill[tone])} />
              <span>{name ?? t('meterSegment', { number: index + 1 })} <span className="tabular-nums text-text">{value.toLocaleString(locale)}</span></span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
