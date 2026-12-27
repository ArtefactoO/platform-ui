import type { ReactNode } from 'react'
import { useUIStrings } from '@artefactoo/platform-ui-core/i18n'
import { cn } from './cn'
import type { StatusTone } from './status-badge'
import { Tooltip } from './tooltip'

export interface StatusStripProps {
  segments: readonly { id?: string; tone: StatusTone; label?: string; detail?: ReactNode }[]
  label?: string
  size?: 'sm' | 'md'
  className?: string
}

export const statusFill: Record<StatusTone, string> = {
  neutral: 'bg-unmg',
  success: 'bg-ok',
  warning: 'bg-warn',
  danger: 'bg-danger',
  info: 'bg-accent-text',
}

export function StatusStrip({ segments, label, size = 'md', className }: StatusStripProps) {
  const { t } = useUIStrings()
  return (
    <div role="group" aria-label={label ?? t('statusHistory')} className={cn('flex min-w-0 flex-wrap gap-1', className)}>
      {segments.map(({ id, tone, label: name, detail }, index) => {
        const bar = cn('block w-1.5 rounded-xs', size === 'sm' ? 'h-4' : 'h-6', statusFill[tone])
        if (name === undefined && detail == null) {
          return <span aria-hidden="true" key={id ?? index} className={bar} />
        }

        return (
          <Tooltip key={id ?? index} content={<>{name}{name !== undefined && detail != null && <br />}{detail}</>}>
            {description => (
              <span
                {...description}
                tabIndex={0}
                role="img"
                aria-label={name ?? (typeof detail === 'string' ? detail : t('details'))}
                className={cn(bar, 'cursor-help focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus')}
              />
            )}
          </Tooltip>
        )
      })}
    </div>
  )
}
