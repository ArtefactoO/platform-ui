import type { ReactNode } from 'react'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { cn } from './cn'
import { CopyButton } from './copy-button'

export interface KeyValueItem {
  id: string
  label: string
  value: ReactNode
  mono?: boolean
  copyValue?: string
  span?: 1 | 2 | 'full'
}

export interface KeyValueGridProps {
  items: readonly KeyValueItem[]
  columns?: 2 | 3
  compact?: boolean
  className?: string
}

export function KeyValueGrid({ items, columns = 2, compact = false, className }: KeyValueGridProps) {
  const { t } = useUIStrings()
  return (
    <dl className={cn('grid grid-cols-1 sm:grid-cols-2', columns === 3 && 'lg:grid-cols-3', compact ? 'gap-x-4 gap-y-2' : 'gap-x-6 gap-y-3', className)}>
      {items.map(({ id, label, value, mono, copyValue, span }) => (
        <div key={id} className={cn('min-w-0', span === 2 && 'sm:col-span-2', span === 'full' && 'col-span-full')}>
          <dt className="text-xs text-muted">{label}</dt>
          <dd className={cn('flex min-w-0 items-center gap-1 text-sm text-text tabular-nums', compact ? 'mt-0.5' : 'mt-1')}>
            <span className={cn('min-w-0 [overflow-wrap:anywhere]', mono && 'font-mono')}>{value}</span>
            {copyValue !== undefined && (
              <CopyButton value={copyValue} label={t('copyField', { label })} compact className="shrink-0" />
            )}
          </dd>
        </div>
      ))}
    </dl>
  )
}
