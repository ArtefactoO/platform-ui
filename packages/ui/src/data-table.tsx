import { useRef, useState, type ReactNode } from 'react'
import {
  flexRender,
  aggregationFns,
  columnFilteringFeature,
  columnGroupingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createExpandedRowModel,
  createGroupedRowModel,
  createSortedRowModel,
  filterFns,
  rowAggregationFeature,
  rowExpandingFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
  useTable,
  type ColumnDef as TanStackColumnDef,
  type GroupingState,
  type OnChangeFn,
  type SortingState,
  type RowData,
} from '@tanstack/react-table'
import { useVirtualizer } from '@tanstack/react-virtual'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { Button } from './button'
import { cn } from './cn'
import { ErrorState } from './empty-state'
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, ChevronsUpDown } from './icons'
import { Skeleton } from './skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './table'

const features = tableFeatures({
  columnFilteringFeature,
  columnGroupingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  rowAggregationFeature,
  rowExpandingFeature,
  rowSelectionFeature,
  rowSortingFeature,
  expandedRowModel: createExpandedRowModel(),
  groupedRowModel: createGroupedRowModel(),
  sortedRowModel: createSortedRowModel(),
  aggregationFns,
  filterFns,
  sortFns,
})

export type ColumnDef<T extends RowData, TValue = unknown> = TanStackColumnDef<typeof features, T, TValue>
export type { GroupingState, OnChangeFn, SortingState } from '@tanstack/react-table'

export type DataTableState =
  | { kind: 'ready' }
  | { kind: 'loading' }
  | { kind: 'error'; message: string; onRetry?: () => void }

export interface DataTableProps<T extends RowData> {
  label: string
  rows: T[]
  columns: ColumnDef<T>[]
  getRowId: (row: T) => string
  state?: DataTableState
  empty?: ReactNode
  onRowClick?: (row: T) => void
  selectedRowId?: string
  defaultSorting?: SortingState
  sorting?: SortingState
  onSortingChange?: OnChangeFn<SortingState>
  grouping?: GroupingState
  density?: 'compact' | 'comfortable'
  embedded?: boolean
  /** Optional for long lists. Rows have a fixed height in this mode. */
  /** Sticky header in a bounded scroll area. Virtual tables always have one. */
  sticky?: boolean
  virtual?: { rowHeight: number; height: number }
}

const ungrouped: GroupingState = []

export function DataTable<T extends RowData>({
  label,
  rows,
  columns,
  getRowId,
  state = { kind: 'ready' },
  empty,
  onRowClick,
  selectedRowId,
  defaultSorting,
  sorting,
  onSortingChange,
  grouping = ungrouped,
  density = 'compact',
  embedded = false,
  virtual,
  sticky = false,
}: DataTableProps<T>) {
  const { t } = useUIStrings()
  const [localSorting, setLocalSorting] = useState<SortingState>(() => defaultSorting ?? [])
  const cellSizing = density === 'comfortable' ? 'h-12 px-4' : undefined
  const scrollRef = useRef<HTMLDivElement>(null)
  const table = useTable({
    features,
    data: rows,
    columns,
    getRowId,
    state: { sorting: sorting ?? localSorting, grouping },
    onSortingChange: (update) => {
      if (sorting === undefined) setLocalSorting(update)
      onSortingChange?.(update)
    },
    autoResetExpanded: false,
    groupedColumnMode: false,
    enableMultiSort: false,
  })
  const { rows: visibleRows } = table.getRowModel()
  const span = Math.max(1, table.getVisibleLeafColumns().length)
  const virtualEnabled = virtual !== undefined && state.kind === 'ready'
  const virtualizer = useVirtualizer({
    count: visibleRows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => virtual?.rowHeight ?? 36,
    getItemKey: (index) => visibleRows[index].id,
    enabled: virtualEnabled,
    overscan: 8,
    initialRect: virtual ? { height: virtual.height, width: 0 } : undefined,
  })
  const virtualRows = virtualizer.getVirtualItems()
  const renderedRows = virtualEnabled
    ? virtualRows.map(({ index }) => visibleRows[index])
    : visibleRows
  const paddingStart = virtualRows[0]?.start ?? 0
  const paddingEnd = virtualRows.length > 0
    ? virtualizer.getTotalSize() - virtualRows[virtualRows.length - 1].end
    : 0
  const headers = table.getHeaderGroups()

  if (state.kind === 'error') {
    return (
      <ErrorState
        message={state.message}
        onRetry={state.onRetry}
        className={embedded ? 'rounded-none border-0 bg-transparent' : undefined}
      />
    )
  }

  return (
    <div
      ref={scrollRef}
      role="region"
      aria-label={label}
      tabIndex={0}
      className={cn(
        'ui-scroll-edges max-w-full overflow-auto overscroll-contain focus-visible:outline-2 focus-visible:outline-focus',
        sticky && !virtualEnabled && 'max-h-[min(60vh,32rem)]',
        embedded ? 'focus-visible:-outline-offset-2' : 'rounded-lg border border-line bg-panel focus-visible:outline-offset-2',
      )}
      style={virtualEnabled ? { height: virtual.height } : undefined}
    >
      <Table
        aria-label={label}
        aria-busy={state.kind === 'loading'}
        aria-rowcount={virtualEnabled ? visibleRows.length + headers.length : undefined}
      >
        <TableHeader className={virtualEnabled || sticky ? 'sticky top-0 z-10 bg-panel/90 backdrop-blur-sm' : undefined}>
          {headers.map((group) => (
            <TableRow key={group.id}>
              {group.headers.map((header) => {
                const sort = header.column.getIsSorted()
                const label = flexRender(header.column.columnDef.header, header.getContext())
                const SortIcon = sort === 'asc' ? ArrowUp : sort === 'desc' ? ArrowDown : ChevronsUpDown
                return (
                  <TableHead
                    key={header.id}
                    className={density === 'comfortable' ? 'h-11 px-4' : undefined}
                    colSpan={header.colSpan}
                    scope={header.colSpan > 1 ? 'colgroup' : 'col'}
                    aria-sort={sort === 'asc' ? 'ascending' : sort === 'desc' ? 'descending' : undefined}
                  >
                    {header.isPlaceholder ? null : header.column.getCanSort() ? (
                      <Button variant="ghost" size="sm" onClick={() => header.column.toggleSorting()}>
                        {label}<SortIcon className="size-3.5" aria-hidden="true" />
                      </Button>
                    ) : label}
                  </TableHead>
                )
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {state.kind === 'loading' ? (
            <TableRow>
              <TableCell colSpan={span} className={cellSizing}>
                <span role="status" className="sr-only">{t('loadingData')}</span>
                <Skeleton aria-hidden="true" className="my-2 h-5 w-full" />
              </TableCell>
            </TableRow>
          ) : !visibleRows.length ? (
            <TableRow><TableCell colSpan={span} className={cellSizing}>{empty ?? t('noData')}</TableCell></TableRow>
          ) : (
            <>
              {paddingStart > 0 && <tr aria-hidden="true"><td colSpan={span} style={{ height: paddingStart }} /></tr>}
              {renderedRows.map((row, index) => {
                const grouped = row.getIsGrouped()
                const expanded = row.getIsExpanded()
                const groupValue = row.groupingColumnId === undefined ? '' : String(row.groupingValue ?? '')
                const rowStyle = virtualEnabled ? { height: virtual.rowHeight } : undefined
                return (
                  <TableRow
                    key={row.id}
                    className={grouped ? 'bg-panel2' : undefined}
                    interaction={!grouped && onRowClick ? 'selectable' : 'static'}
                    onClick={!grouped && onRowClick ? () => onRowClick(row.original) : undefined}
                    selected={!grouped && selectedRowId !== undefined ? row.id === selectedRowId : undefined}
                    style={rowStyle}
                    aria-rowindex={virtualEnabled ? virtualRows[index].index + headers.length + 1 : undefined}
                  >
                    {grouped ? (
                      <TableCell colSpan={span} className={cellSizing} style={rowStyle}>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="max-w-full whitespace-normal text-left"
                          aria-expanded={expanded}
                          onClick={row.getToggleExpandedHandler()}
                        >
                          {expanded ? <ChevronDown aria-hidden="true" className="size-4 shrink-0" />
                            : <ChevronRight aria-hidden="true" className="size-4 shrink-0" />}
                          <span className="[overflow-wrap:anywhere]">{groupValue}</span>
                          <span className="text-muted">{row.getLeafRows().filter((leaf) => !leaf.getIsGrouped()).length}</span>
                        </Button>
                      </TableCell>
                    ) : row.getVisibleCells().map((cell) => (
                      <TableCell
                        key={cell.id}
                        className={cellSizing}
                        overflow={virtualEnabled ? 'nowrap' : 'wrap'}
                        style={rowStyle}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </TableCell>
                    ))}
                  </TableRow>
                )
              })}
              {paddingEnd > 0 && <tr aria-hidden="true"><td colSpan={span} style={{ height: paddingEnd }} /></tr>}
            </>
          )}
        </TableBody>
      </Table>
    </div>
  )
}
