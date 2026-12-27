import type { ReactNode } from 'react'
import { useUIStrings } from '@artefactoo/platform-ui-core/i18n'
import { cn } from './cn'
import { CopyButton } from './copy-button'

export interface KeyValueItem {
  id: string
  label: string
  value: ReactNode
  mono?: boolean
  copyValue?: string
}

export interface KeyValueGridProps {
  items: readonly KeyValueItem[]
  className?: string
}

export function KeyValueGrid({ items, className }: KeyValueGridProps) {
  const { t } = useUIStrings()
  return (
    <dl className={cn('grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2', className)}>
      {items.map(({ id, label, value, mono, copyValue }) => (
        <div key={id} className="min-w-0">
          <dt className="text-xs text-muted">{label}</dt>
          <dd className="mt-1 flex min-w-0 items-center gap-1 text-sm text-text tabular-nums">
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
