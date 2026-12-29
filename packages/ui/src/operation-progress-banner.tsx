import type { ReactNode } from 'react'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { Button } from './button'
import { cn } from './cn'
import { ElapsedTime } from './elapsed-time'
import { IconButton } from './icon-button'
import { X } from './icons'
import { ProgressBar } from './progress'
import { Spinner } from './spinner'
import { StatusBadge, type StatusTone } from './status-badge'

export type OperationProgressStatus = 'running' | 'success' | 'error' | 'warning'

export interface OperationProgressBannerProps {
  status: OperationProgressStatus
  label: ReactNode
  statusText?: ReactNode
  /** Unix time in milliseconds or an ISO timestamp. */
  startedAt?: number | string
  compact?: boolean
  details?: ReactNode
  onOpenDetails?: () => void
  onClose?: () => void
  className?: string
}

const statuses = {
  running: { tone: 'info', message: 'operationRunning' },
  success: { tone: 'success', message: 'operationSuccess' },
  error: { tone: 'danger', message: 'operationError' },
  warning: { tone: 'warning', message: 'operationWarning' },
} as const satisfies Record<OperationProgressStatus, { tone: StatusTone; message: string }>

export function OperationProgressBanner({
  status, label, statusText, startedAt, compact, details, onOpenDetails, onClose, className,
}: OperationProgressBannerProps) {
  const { t } = useUIStrings()
  const { tone, message } = statuses[status]

  return (
    <div className={cn(
      'relative min-w-0 rounded-md border border-line bg-panel2',
      compact ? 'px-2 py-1.5' : 'p-3',
      className,
    )}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <div role="status" className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-sm [overflow-wrap:anywhere]">
          {status === 'running' && <Spinner className="shrink-0 text-info" />}
          <div className="min-w-0 font-medium text-text">{label}</div>
          <StatusBadge tone={tone}>{statusText ?? t(message)}</StatusBadge>
        </div>
        {status === 'running' && <ElapsedTime startedAt={startedAt} />}
        {onOpenDetails && <Button size="sm" variant="ghost" onClick={onOpenDetails}>{t('details')}</Button>}
        {onClose && <IconButton compact label={t('dismissNotice')} icon={<X size={14} aria-hidden="true" />} onClick={onClose} />}
      </div>
      {details != null && <div className="mt-2 text-sm text-muted [overflow-wrap:anywhere]">{details}</div>}
      {status === 'running' && (
        <div className="pointer-events-none absolute inset-x-px bottom-0.5">
          <ProgressBar indeterminate size="sm" tone="info" />
        </div>
      )}
    </div>
  )
}
