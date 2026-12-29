import type { MouseEvent, ReactNode } from 'react'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { cn } from './cn'
import { ChevronRight } from './icons'

export interface BreadcrumbItem {
  label: ReactNode
  href?: string
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void
}

export interface BreadcrumbsProps {
  items: readonly BreadcrumbItem[]
  label?: string
  className?: string
}

export function Breadcrumbs({ items, label, className }: BreadcrumbsProps) {
  const { t } = useUIStrings()
  if (!items.length) return null
  return (
    <nav aria-label={label ?? t('breadcrumbs')} className={cn('min-w-0 overflow-x-auto', className)}>
      <ol role="list" className="flex min-w-0 items-center gap-1 py-0.5 text-xs text-muted">
        {items.map((item, index) => {
          const last = index === items.length - 1
          return (
            <li key={index} aria-current={last ? 'page' : undefined}
              className={cn('flex items-center gap-1', last ? 'min-w-0 text-text' : 'shrink-0')}>
              {index > 0 && <ChevronRight className="size-3 shrink-0 rtl:rotate-180" aria-hidden="true" />}
              {last ? <span className="truncate">{item.label}</span>
                : item.href !== undefined || item.onClick !== undefined ? (
                    <a href={item.href ?? '#'} onClick={event => {
                      item.onClick?.(event)
                      if (item.href === undefined) event.preventDefault()
                    }} className="rounded px-0.5 hover:text-text hover:underline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus">
                      {item.label}
                    </a>
                  ) : <span>{item.label}</span>}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
