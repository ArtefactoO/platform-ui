import { useEffect, useState } from 'react'
import { useUIStrings } from '@artefactoo/platform-ui-core/i18n'

export function ElapsedTime({ startedAt }: { startedAt?: number | string }) {
  const timestamp = typeof startedAt === 'string' ? Date.parse(startedAt) : startedAt
  if (timestamp === undefined || !Number.isFinite(timestamp)) return null
  return <ElapsedTimer key={timestamp} startedAt={timestamp} />
}

function ElapsedTimer({ startedAt }: { startedAt: number }) {
  const { t } = useUIStrings()
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1_000)
    return () => window.clearInterval(timer)
  }, [])

  const elapsed = Math.max(0, Math.floor((now - startedAt) / 1_000))
  const hours = Math.floor(elapsed / 3_600)
  const minutes = Math.floor(elapsed / 60) % 60
  const seconds = elapsed % 60
  const duration = (hours > 0 ? [hours, minutes, seconds] : [minutes, seconds])
    .map(unit => String(unit).padStart(2, '0')).join(':')

  return (
    <span role="timer" aria-live="off" className="shrink-0 text-xs tabular-nums text-muted">
      <span className="sr-only">{t('operationElapsed', { duration })}</span>
      <span aria-hidden="true">{duration}</span>
    </span>
  )
}
