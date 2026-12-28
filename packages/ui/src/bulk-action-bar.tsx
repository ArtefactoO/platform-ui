import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { Button } from './button'

export interface BulkActionBarProps {
  selectedCount: number
  actions: ReactNode
  onClear: () => void
  'aria-label'?: string
}

export function BulkActionBar({ selectedCount, actions, onClear, 'aria-label': label }: BulkActionBarProps) {
  const { locale, t } = useUIStrings()
  const barRef = useRef<HTMLDivElement>(null)
  const visible = selectedCount > 0
  useLayoutEffect(() => {
    barRef.current?.toggleAttribute('inert', !visible)
  }, [visible])

  return (
    <div ref={barRef} role="region" aria-label={label ?? t('bulkActions')} aria-hidden={!visible || undefined}
      data-state={visible ? 'open' : 'closed'}
      className="ui-bulk-action-bar sticky bottom-0 z-20">
      <div className="min-h-0 overflow-clip [overflow-clip-margin:4px]">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-panel p-2 text-text shadow-[var(--elevation-2)]">
          <span role="status" className="px-1 text-sm font-medium">
            {t('bulkSelected', { count: new Intl.NumberFormat(locale).format(selectedCount) })}
          </span>
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
            {actions}
            <Button disabled={!visible} variant="ghost" onClick={onClear}>{t('bulkClear')}</Button>
          </div>
        </div>
      </div>
    </div>
  )
}
