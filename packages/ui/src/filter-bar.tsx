import type { ReactNode } from 'react'
import { useUIStrings } from '@artefactoo/platform-ui-core/i18n'
import { Button } from './button'
import { cn } from './cn'

export interface FilterBarProps {
  label: string
  children: ReactNode
  actions?: ReactNode
  result?: ReactNode
  onReset?: () => void
  className?: string
}

export function FilterBar({ label, children, actions, result, onReset, className }: FilterBarProps) {
  const { t } = useUIStrings()

  return (
    <div role="group" aria-label={label} className={cn('flex flex-wrap items-center gap-2', className)}>
      {children}
      {onReset && <Button variant="ghost" onClick={onReset}>{t('resetFilters')}</Button>}
      {actions}
      {result !== undefined && <span role="status" className="text-sm text-muted">{result}</span>}
    </div>
  )
}
