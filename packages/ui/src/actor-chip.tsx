import type { ReactNode } from 'react'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { Bot } from './icons'
import { cn } from './cn'

export interface ActorChipProps {
  actor?: string | null
  system?: boolean
  fallback?: ReactNode
  className?: string
}

export function ActorChip({ actor, system, fallback, className }: ActorChipProps) {
  const { t } = useUIStrings()
  const name = actor?.trim()
  if (!name) {
    return (
      <span className={cn('text-faint', className)}>
        {fallback ?? <><span aria-hidden="true">–</span><span className="sr-only">{t('noData')}</span></>}
      </span>
    )
  }
  const isSystem = system ?? /^(system:|scheduler|agent:|auto)/i.test(name)
  return (
    <span
      className={cn(
        'inline-flex min-w-0 max-w-[14rem] items-center gap-1 rounded border px-1.5 font-sans text-xs align-middle',
        isSystem ? 'border-info/40 bg-info-soft text-text' : 'border-line bg-panel2 text-text/90',
        className,
      )}
      title={actor ?? undefined}
    >
      {isSystem && <Bot aria-hidden="true" className="size-3 shrink-0 text-info" />}
      <span className="truncate">{name}</span>
    </span>
  )
}
