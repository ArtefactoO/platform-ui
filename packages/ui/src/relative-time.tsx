import { useEffect, useMemo, useState, type ComponentPropsWithoutRef, type ReactNode } from 'react'
import { dateFormatter, useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { relativeTimeParts, useTimezone } from '@sintezza/platform-ui-core/timezone'
import { cn } from './cn'
import { Tooltip } from './tooltip'

export type TimeValue = Date | string | number | null | undefined
export type DateTimeFormatOptions = Omit<Intl.DateTimeFormatOptions, 'timeZone'>

function asDate(value: TimeValue): Date | null {
  if (value == null) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isFinite(date.getTime()) ? date : null
}

export function useTimeFormat() {
  const { timeZone } = useTimezone()
  const { locale, t } = useUIStrings()
  return useMemo(() => {
    const formatter = (defaults: DateTimeFormatOptions) => (value: TimeValue, options = defaults) => {
      const date = asDate(value)
      return date ? dateFormatter(locale, { ...options, timeZone }).format(date) : ''
    }
    const numbers = new Intl.NumberFormat(locale)
    return {
      formatDateTime: formatter({ dateStyle: 'medium', timeStyle: 'short' }),
      formatDate: formatter({ dateStyle: 'medium' }),
      formatTime: formatter({ hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }),
      formatRelative(value: TimeValue, now: Date | number = Date.now()): string {
        if (value == null) return ''
        const parts = relativeTimeParts(value, now)
        if (!parts) return ''
        const interval = t(parts.unit, { count: numbers.format(parts.count) })
        return parts.future ? t('relativeFuture', { interval }) : interval
      },
    }
  }, [locale, t, timeZone])
}

export interface RelativeTimeProps extends Omit<ComponentPropsWithoutRef<'time'>, 'dateTime' | 'children'> {
  value: TimeValue
  fallback?: ReactNode
  /** Pass 0 to disable the timer. */
  refreshIntervalMs?: number
  tooltip?: boolean
}

export function RelativeTime({
  value, fallback = '—', refreshIntervalMs = 15_000, tooltip = true, className, ...props
}: RelativeTimeProps) {
  const { formatRelative, formatDateTime } = useTimeFormat()
  const timestamp = asDate(value)?.getTime()
  const [, setNow] = useState(Date.now)

  useEffect(() => {
    if (timestamp === undefined || !Number.isFinite(refreshIntervalMs) || refreshIntervalMs <= 0) return
    let timer: number | undefined
    const refresh = () => {
      const next = Date.now()
      setNow(previous => formatRelative(timestamp, previous) === formatRelative(timestamp, next) ? previous : next)
    }
    const sync = () => {
      window.clearInterval(timer)
      if (!document.hidden) {
        refresh()
        timer = window.setInterval(refresh, Math.min(refreshIntervalMs, 2_147_483_647))
      }
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [timestamp, refreshIntervalMs, formatRelative])

  if (timestamp === undefined) return <>{fallback}</>
  const label = formatRelative(timestamp)
  const dateTime = new Date(timestamp).toISOString()
  const timeClassName = cn('whitespace-nowrap tabular-nums', className)
  if (!tooltip) return <time {...props} className={timeClassName} dateTime={dateTime} suppressHydrationWarning>{label}</time>
  return (
    <Tooltip content={formatDateTime(timestamp, { dateStyle: 'medium', timeStyle: 'long' })}>
      {description => (
        <time {...props} className={timeClassName} dateTime={dateTime} tabIndex={props.tabIndex ?? 0}
          aria-describedby={[props['aria-describedby'], description['aria-describedby']].filter(Boolean).join(' ') || undefined}
          suppressHydrationWarning>
          {label}
        </time>
      )}
    </Tooltip>
  )
}
