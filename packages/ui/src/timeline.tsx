import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { useUIStrings } from '@artefactoo/platform-ui-core/i18n'
import { cn } from './cn'
import { motionTransition } from './motion'
import { StatusBadge, type StatusTone } from './status-badge'

const pointTone: Record<StatusTone, string> = {
  neutral: 'bg-unmg',
  success: 'bg-ok',
  warning: 'bg-warn',
  danger: 'bg-danger',
  info: 'bg-accent-text',
}

export interface TimelineEntry {
  id: string
  title: ReactNode
  time: { dateTime: string; label: string }
  details?: ReactNode
  status?: { label: string; tone?: StatusTone }
}

export interface TimelineProps {
  entries: readonly TimelineEntry[]
  label: string
  empty?: ReactNode
  /** Enable for user-initiated list changes. Leave off for polling. */
  animate?: boolean
  className?: string
}

export function Timeline({ entries, label, empty, animate = false, className }: TimelineProps) {
  const { t } = useUIStrings()
  const reducedMotion = useReducedMotion()

  if (!entries.length) return <p className="text-sm text-muted">{empty ?? t('noData')}</p>

  return (
    <ol
      role="list"
      aria-label={label}
      className={cn('m-0 list-none p-0', className)}
    >
      {entries.map(({ id, title, time, details, status }) => (
        <motion.li
          key={id}
          layout={animate && !reducedMotion ? 'position' : false}
          transition={motionTransition('layout', reducedMotion)}
          className="group grid grid-cols-[auto_1fr] gap-x-3"
        >
          <div aria-hidden="true" className="flex flex-col items-center">
            <span className={cn('mt-1.5 size-2 rounded-full', pointTone[status?.tone ?? 'neutral'])} />
            <span className="w-px flex-1 bg-line-strong group-last:hidden" />
          </div>
          <div className="min-w-0 pb-4 [overflow-wrap:anywhere]">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-medium text-text">{title}</span>
              <time className="text-xs text-muted tabular-nums" dateTime={time.dateTime}>{time.label}</time>
              {status && <StatusBadge tone={status.tone}>{status.label}</StatusBadge>}
            </div>
            {details !== undefined && <div className="mt-1 text-sm text-muted">{details}</div>}
          </div>
        </motion.li>
      ))}
    </ol>
  )
}
