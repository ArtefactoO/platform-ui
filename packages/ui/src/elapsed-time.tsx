import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'

export function ElapsedTime({ startedAt }: { startedAt?: number | string }) {
  const timestamp = typeof startedAt === 'string' ? Date.parse(startedAt) : startedAt
  if (timestamp === undefined || !Number.isFinite(timestamp)) return null
  return <ElapsedTimer key={timestamp} startedAt={timestamp} />
}

function ElapsedTimer({ startedAt }: { startedAt: number }) {
  const { t } = useUIStrings()
  const now = useTimerClock(true)
  const elapsed = Math.max(0, Math.floor((now - startedAt) / 1_000))
  const duration = formatTimerDuration(elapsed)

  return (
    <span role="timer" aria-live="off" className="shrink-0 text-xs tabular-nums text-muted">
      <span className="sr-only">{t('operationElapsed', { duration })}</span>
      <span aria-hidden="true">{duration}</span>
    </span>
  )
}

export interface CountdownProps {
  deadline: string | number
  onExpire?: () => void
  expiredLabel?: ReactNode
  pauseWhenHidden?: boolean
}

export function Countdown({ deadline, ...props }: CountdownProps) {
  const timestamp = typeof deadline === 'string' ? Date.parse(deadline) : deadline
  if (!Number.isFinite(timestamp)) return null
  return <CountdownTimer key={timestamp} {...props} deadline={timestamp} />
}

function CountdownTimer({ deadline, onExpire, expiredLabel, pauseWhenHidden = true }: Omit<CountdownProps, 'deadline'> & { deadline: number }) {
  const { t, locale } = useUIStrings()
  const now = useTimerClock(pauseWhenHidden, deadline)
  const expired = now >= deadline
  const notified = useRef(false)
  useEffect(() => {
    if (!expired || notified.current || !onExpire) return
    notified.current = true
    onExpire()
  }, [expired, onExpire])

  const duration = formatTimerDuration(Math.max(0, Math.ceil((deadline - now) / 1_000)), locale)
  return (
    <span role="timer" aria-live="off" className="shrink-0 whitespace-nowrap tabular-nums">
      {expired ? (expiredLabel ?? t('countdownExpired')) : (
        <>
          <span className="sr-only">{t('countdownRemaining', { duration })}</span>
          <span aria-hidden="true">{duration}</span>
        </>
      )}
    </span>
  )
}

function formatTimerDuration(totalSeconds: number, locale = 'en-GB') {
  const hours = Math.floor(totalSeconds / 3_600)
  const minutes = Math.floor(totalSeconds / 60) % 60
  const seconds = totalSeconds % 60
  const units = hours > 0 ? [hours, minutes, seconds] : [minutes, seconds]
  const formatter = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2, useGrouping: false })
  return units.map(unit => formatter.format(unit)).join(':')
}

function useTimerClock(pauseWhenHidden: boolean, deadline = Infinity) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    let timer: number | undefined
    const stop = () => window.clearInterval(timer)
    const update = () => {
      const current = Date.now()
      setNow(current)
      if (current >= deadline) stop()
      return current
    }
    const resume = () => {
      stop()
      if (pauseWhenHidden && document.hidden) return
      if (update() < deadline) timer = window.setInterval(update, 1_000)
    }
    if (pauseWhenHidden) document.addEventListener('visibilitychange', resume)
    resume()
    return () => {
      stop()
      if (pauseWhenHidden) document.removeEventListener('visibilitychange', resume)
    }
  }, [deadline, pauseWhenHidden])
  return now
}
