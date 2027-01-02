import { useId, type ReactNode } from 'react'
import { cn } from './cn'

const toneColor = {
  neutral: 'var(--muted)',
  info: 'var(--info)',
  warning: 'var(--warn)',
  success: 'var(--ok)',
  danger: 'var(--danger-text)',
}

export interface StageProgressProps {
  label: ReactNode
  reason?: ReactNode
  value?: number
  tone?: keyof typeof toneColor
  showTrack?: boolean
  className?: string
}

export function StageProgress({
  label, reason, value = 28, tone = 'neutral', showTrack = true, className,
}: StageProgressProps) {
  const labelId = useId()
  const reasonId = useId()
  const progress = Number.isNaN(value) ? 28 : Math.min(100, Math.max(0, value))
  return (
    <div data-slot="stage-progress" className={cn('@container grid min-w-0 gap-1.5', className)}>
      <div className="grid min-w-0 gap-x-3 gap-y-0.5 text-xs @sm:flex @sm:justify-between">
        <span id={labelId} className="min-w-0 font-medium text-text [overflow-wrap:anywhere] @sm:truncate">{label}</span>
        {reason != null && <span id={reasonId} className="min-w-0 text-muted [overflow-wrap:anywhere] @sm:truncate">{reason}</span>}
      </div>
      {showTrack && (
        <div role="progressbar" aria-labelledby={labelId} aria-describedby={reason == null ? undefined : reasonId}
          aria-valuenow={progress} className="h-1.5 overflow-hidden rounded-sm bg-line">
          <div data-slot="stage-progress-fill"
            className="h-full origin-left transition-[width,background-color] duration-(--motion-fast) ease-out rtl:origin-right ui-motion-reduce:transition-none"
            style={{ width: progress + '%', backgroundColor: toneColor[tone] }} />
        </div>
      )}
    </div>
  )
}
