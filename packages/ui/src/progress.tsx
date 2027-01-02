import { useId, useState, type ReactNode } from 'react'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { Button } from './button'
import { cn } from './cn'
const statusFill = {
  neutral: 'bg-unmg',
  success: 'bg-ok',
  warning: 'bg-warn',
  danger: 'bg-danger',
  info: 'bg-info',
} as const

export type StatusTone = keyof typeof statusFill

export interface ProgressBarProps {
  value?: number
  indeterminate?: boolean
  tone?: 'accent' | 'info' | 'ok' | 'warn' | 'danger'
  size?: 'sm' | 'md'
  label?: ReactNode
  showValue?: boolean
  className?: string
}

const progressFill = { accent: 'bg-accent', info: 'bg-info', ok: 'bg-ok', warn: 'bg-warn', danger: 'bg-danger' }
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
  segments: readonly { id: string; value: number; tone: StatusTone; label?: string; animated?: boolean }[]
  label?: string
  showLegend?: boolean
  size?: 'sm' | 'md'
  className?: string
  selectedId?: string | null
  onSelect?: (id: string | null) => void
}

type MeterHover = { id: string; source: 'strip' | 'legend' }

export function SegmentedMeter({
  segments, label, showLegend, size = 'md', className, selectedId, onSelect,
}: SegmentedMeterProps) {
  const { t, locale } = useUIStrings()
  const [hover, setHover] = useState<MeterHover | null>(null)
  const normalized = segments.map((segment, index) => ({
    ...segment,
    label: segment.label ?? t('meterSegment', { number: index + 1 }),
    value: Number.isFinite(segment.value) ? Math.max(0, segment.value) : 0,
  }))
  const scale = normalized.reduce((max, segment) => Math.max(max, segment.value), 0) || 1
  const interactive = onSelect !== undefined
  const selectedSegment = interactive ? normalized.find(({ id }) => id === selectedId) : undefined
  const active = selectedSegment !== undefined
  const visibleSegments = normalized.filter(({ value }) => value > 0)
  const hoveredId = hover && interactive && (hover.source === 'strip' || showLegend !== false)
    && visibleSegments.some(({ id }) => id === hover.id) ? hover.id : null
  if (hover && hoveredId === null) setHover(null)

  const clearHover = (id: string, source: MeterHover['source']) => {
    setHover(previous => previous?.id === id && previous.source === source ? null : previous)
  }
  const focusClass = 'focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-focus'

  return (
    <div role="group" aria-label={label ?? t('distribution')} className={cn('min-w-0', className)}>
      <div aria-hidden={interactive ? undefined : true} className={cn('flex rounded-full', interactive ? 'min-h-6 items-center' : 'gap-px overflow-hidden bg-panel2', trackHeight[size])}>
        {interactive && visibleSegments.length === 0 && (
          <span aria-hidden="true" className={cn('w-full rounded-full bg-panel2', trackHeight[size])} />
        )}
        {visibleSegments.map(({ id, tone, value, label: name, animated }) => interactive ? (
          <button
            key={id}
            type="button"
            aria-label={name}
            aria-pressed={id === selectedId}
            onClick={() => onSelect(id === selectedId ? null : id)}
            onMouseEnter={() => setHover({ id, source: 'strip' })}
            onMouseLeave={() => clearHover(id, 'strip')}
            onBlur={() => clearHover(id, 'strip')}
            ref={element => { if (element) element.style.flex = value / scale + ' 1 0%' }}
            className={cn(
              'flex min-h-6 min-w-0 cursor-pointer items-center rounded-none outline-offset-1 first:rounded-l-full last:rounded-r-full',
              focusClass,
            )}
          >
            <span aria-hidden="true" className={cn(
              'w-full rounded-[inherit] transition-opacity ui-motion-reduce:transition-none',
              trackHeight[size], statusFill[tone],
              (active || hoveredId !== null) && (id === selectedId || id === hoveredId ? 'opacity-100' : active ? 'opacity-45' : 'opacity-55'),
              animated === true && 'ui-meter-shimmer',
            )} />
          </button>
        ) : (
          <span key={id} className={cn(statusFill[tone], animated === true && 'ui-meter-shimmer')} style={{ flex: value / scale + ' 1 0%' }} />
        ))}
      </div>
      {onSelect && showLegend === false && selectedSegment?.value === 0 && (
        <Button type="button" size="sm" variant="outline" aria-pressed onClick={() => onSelect(null)}>
          {t('bulkClear')}
        </Button>
      )}
      {normalized.length > 0 && (
        <ul role="list" className={(showLegend ?? interactive) ? 'mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted' : 'sr-only'}>
          {normalized.map(({ id, label: name, tone, value }) => {
            const selected = id === selectedId
            const highlighted = hoveredId === id
            const content = <>
              <span aria-hidden="true" className={cn(
                'size-1.5 shrink-0 rounded-full transition-opacity ui-motion-reduce:transition-none',
                statusFill[tone],
                active && !selected && !highlighted && 'opacity-60',
              )} />
              <span>{name} <span className={cn('tabular-nums', (!active || selected || highlighted) && 'text-text')}>{value.toLocaleString(locale)}</span></span>
            </>
            const classes = 'inline-flex max-w-full items-center gap-1.5 [overflow-wrap:anywhere]'
            return interactive && showLegend !== false ? (
              <li key={id} className="min-w-0">
                <button
                  type="button"
                  aria-pressed={selected}
                  disabled={value === 0 && !selected}
                  onClick={() => onSelect(selected ? null : id)}
                  onMouseEnter={value > 0 ? () => setHover({ id, source: 'legend' }) : undefined}
                  onMouseLeave={() => clearHover(id, 'legend')}
                  onBlur={() => clearHover(id, 'legend')}
                  className={cn(
                    classes, focusClass, 'min-h-6 cursor-pointer rounded px-1 disabled:cursor-not-allowed disabled:opacity-50',
                    selected
                      ? 'bg-selected font-medium text-text ring-1 ring-line-strong'
                      : 'enabled:hover:bg-panel2 enabled:hover:ring-1 enabled:hover:ring-line enabled:hover:text-text',
                    !selected && highlighted && 'bg-panel2 ring-1 ring-line text-text',
                  )}
                >
                  {content}
                </button>
              </li>
            ) : <li key={id} className={classes}>{content}</li>
          })}
        </ul>
      )}
    </div>
  )
}
