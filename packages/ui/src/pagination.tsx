import { useUIStrings } from '@artefactoo/platform-ui-core/i18n'
import { Button } from './button'
import { ChevronLeft, ChevronRight } from './icons'
import { cn } from './cn'

export type PaginationProps = {
  className?: string
  loading?: boolean
} & ({
  mode?: 'page'
  page: number
  pageCount: number
  onPageChange: (page: number) => void
} | {
  mode: 'cursor'
  count: number
  total?: number
  hasMore: boolean
  onLoadMore: () => void
})

export function Pagination(props: PaginationProps) {
  const { t, locale } = useUIStrings()
  const count = (value: number) => value.toLocaleString(locale)
  return (
    <nav aria-label={t('pagination')} className={cn('flex flex-wrap items-center justify-between gap-2 text-sm', props.className)}>
      {props.mode === 'cursor' ? (
        <>
          <span aria-live="polite" className="text-muted">
            {props.total === undefined ? t('paginationShown', { count: count(props.count) })
              : t('paginationShownTotal', { count: count(props.count), total: count(props.total) })}
          </span>
          {props.hasMore && <Button variant="outline" size="sm" disabled={props.loading} onClick={props.onLoadMore}>
            {props.loading ? t('loading') : t('loadMore')}
          </Button>}
        </>
      ) : (
        <>
          <span aria-live="polite" className="text-muted">
            {props.pageCount > 0 ? t('paginationPage', { page: count(props.page), total: count(props.pageCount) }) : t('noData')}
          </span>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="sm" aria-label={t('previousPage')} disabled={props.loading || props.page <= 1 || props.pageCount <= 0} onClick={() => props.onPageChange(props.page - 1)}>
              <ChevronLeft aria-hidden="true" className="size-4" />
            </Button>
            <Button variant="outline" size="sm" aria-label={t('nextPage')} disabled={props.loading || props.page >= props.pageCount} onClick={() => props.onPageChange(props.page + 1)}>
              <ChevronRight aria-hidden="true" className="size-4" />
            </Button>
          </div>
        </>
      )}
    </nav>
  )
}
