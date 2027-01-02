import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ForwardedRef, type MouseEvent, type ReactElement, type ReactNode, type RefAttributes, type TouchEvent } from 'react'
import {
  flexRender,
  aggregationFns,
  columnFilteringFeature,
  columnGroupingFeature,
  columnResizingFeature,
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
  type ColumnSizingState,
  type GroupingState,
  type OnChangeFn,
  type SortingState,
  type RowData,
} from '@tanstack/react-table'
import { useVirtualizer } from '@tanstack/react-virtual'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { Button } from './button'
import { cn } from './cn'
import { useTablePreferences, type ColumnWidthLimits } from './data-table-preferences'
import { ErrorState } from './empty-state'
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, ChevronsUpDown } from './icons'
import { Skeleton } from '@heroui/react/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './table'
import { useListHotkeys } from './use-list-hotkeys'

const features = tableFeatures({
  columnFilteringFeature,
  columnGroupingFeature,
  columnResizingFeature,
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

export interface DataTableHandle {
  focusRow(id: string): void
}

export interface DataTableProps<T extends RowData> {
  label: string
  rows: T[]
  busy?: boolean
  columns: ColumnDef<T>[]
  getRowId: (row: T) => string
  state?: DataTableState
  empty?: ReactNode
  onRowClick?: (row: T) => void
  /** Show a trailing indicator when onRowClick is provided. */
  rowChevron?: boolean
  selectedRowId?: string | null
  keyboardNavigation?: boolean
  onRowSelect?: (row: T) => void
  onClearSelection?: () => void
  persistKey?: string
  enableColumnResizing?: boolean
  onColumnSizingChange?: OnChangeFn<ColumnSizingState>
  defaultSorting?: SortingState
  sorting?: SortingState
  onSortingChange?: OnChangeFn<SortingState>
  grouping?: GroupingState
  density?: 'compact' | 'comfortable'
  embedded?: boolean
  /** Sticky header in a bounded scroll area. Virtual tables always have one. */
  sticky?: boolean
  /** Optional for long lists. Rows have a fixed height in this mode. */
  virtual?: { rowHeight: number; height: number }
}

function columnId<T extends RowData>(column: ColumnDef<T>) {
  return column.id ?? ('accessorKey' in column && column.accessorKey != null
    ? String(column.accessorKey).replaceAll('.', '_')
    : typeof column.header === 'string' ? column.header : undefined)
}

function leafIds<T extends RowData>(columns: readonly ColumnDef<T>[]): string[] {
  return columns.flatMap(column => {
    if ('columns' in column && column.columns?.length) return leafIds(column.columns)
    const id = columnId(column)
    return id === undefined ? [] : [id]
  })
}

function sizeColumns<T extends RowData>(columns: readonly ColumnDef<T>[], limits: Map<string, ColumnWidthLimits>): ColumnDef<T>[] {
  return columns.map(column => {
    if ('columns' in column && column.columns?.length) return { ...column, columns: sizeColumns(column.columns, limits) }
    const sortable = column.enableSorting !== false && ('accessorKey' in column || 'accessorFn' in column)
    // Fit two 44 px touch controls and leave room for the header label.
    const floor = column.enableResizing === false ? (sortable ? 44 : 0) : 96
    const minSize = Math.max(column.minSize ?? 20, floor)
    const maxSize = Math.max(column.maxSize ?? Number.MAX_SAFE_INTEGER, minSize)
    const id = columnId(column)
    if (id !== undefined) limits.set(id, { minSize, maxSize })
    return { ...column, minSize, maxSize }
  })
}

const unsorted: SortingState = []
const ungrouped: GroupingState = []

export const DataTable = forwardRef(function DataTable<T extends RowData>({
  label,
  rows,
  busy = false,
  columns,
  getRowId,
  state: queryState = { kind: 'ready' },
  empty,
  onRowClick,
  rowChevron = false,
  selectedRowId,
  keyboardNavigation = false,
  onRowSelect,
  onClearSelection,
  persistKey,
  enableColumnResizing = false,
  onColumnSizingChange,
  defaultSorting = unsorted,
  sorting,
  onSortingChange,
  grouping = ungrouped,
  density = 'compact',
  embedded = false,
  virtual,
  sticky = false,
}: DataTableProps<T>, ref: ForwardedRef<DataTableHandle>) {
  const { t } = useUIStrings()
  const state = busy && queryState.kind === 'loading' && rows.length > 0 ? { kind: 'ready' as const } : queryState
  const persistedIds = useMemo(() => persistKey ? new Set(leafIds(columns)) : undefined, [columns, persistKey])
  const sizing = useMemo(() => {
    if (!enableColumnResizing) return
    const limits = new Map<string, ColumnWidthLimits>()
    return { columns: sizeColumns(columns, limits), limits }
  }, [columns, enableColumnResizing])
  const preferences = useTablePreferences(persistedIds, persistKey, defaultSorting, sorting, sizing?.limits)
  const headingText = 'text-xs font-medium text-muted normal-case tracking-normal'
  const cellSizing = density === 'comfortable' ? 'h-12 px-4' : undefined
  const showChevron = rowChevron && onRowClick !== undefined
  const scrollRef = useRef<HTMLDivElement>(null)
  const [viewportWidth, setViewportWidth] = useState(0)
  useEffect(() => {
    const viewport = scrollRef.current
    if ((!enableColumnResizing && !showChevron) || state.kind === 'error' || !viewport) return
    const measure = () => setViewportWidth(viewport.clientWidth)
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(viewport)
    return () => observer.disconnect()
  }, [enableColumnResizing, showChevron, state.kind])
  const table = useTable({
    features,
    data: rows,
    columns: sizing?.columns ?? columns,
    getRowId,
    state: { sorting: preferences.sorting, grouping, columnSizing: preferences.columnSizing },
    enableColumnResizing,
    onColumnSizingChange: commitColumnSizing,
    onSortingChange: (update) => {
      if (sorting === undefined) preferences.setLocalSorting(update)
      onSortingChange?.(update)
    },
    autoResetExpanded: false,
    groupedColumnMode: false,
    enableMultiSort: false,
  })
  function commitColumnSizing(update: Parameters<OnChangeFn<ColumnSizingState>>[0]) {
    const resize = table.atoms.columnResizing?.get()
    if (resize?.isResizingColumn && resize.deltaOffset === 0) return
    preferences.setColumnSizing(update)
    onColumnSizingChange?.(update)
  }

  const { rows: visibleRows } = table.getRowModel()
  const chevronWidth = 28
  const leafColumns = table.getVisibleLeafColumns()
  const lastColumn = leafColumns.at(-1)
  const dataWidth = enableColumnResizing ? table.getTotalSize() : 0
  const trailingWidth = showChevron ? chevronWidth : 0
  // Only the last data column fills spare space so earlier resize boundaries stay in place.
  const spareWidth = Math.max(0, viewportWidth - dataWidth - trailingWidth)
  const columnWidth = (column: (typeof leafColumns)[number]) => column.getSize() + (column === lastColumn ? spareWidth : 0)
  const span = Math.max(1, leafColumns.length + Number(showChevron))
  const emptyContent = (
    <div
      className={cn(
        'sticky start-0 max-w-full px-3 text-center',
        density === 'comfortable' && 'px-4',
        empty == null || typeof empty === 'string' ? 'py-8 text-sm text-muted' : 'py-2',
      )}
      style={showChevron && viewportWidth > 0 ? { width: viewportWidth } : undefined}
    >
      {empty ?? t('noData')}
    </div>
  )
  const virtualEnabled = virtual !== undefined && state.kind === 'ready'
  const stickyHeader = sticky || virtualEnabled
  const virtualizer = useVirtualizer({
    count: visibleRows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => virtual?.rowHeight ?? 36,
    getItemKey: (index) => visibleRows[index].id,
    enabled: virtualEnabled,
    overscan: 8,
    initialRect: virtual ? { height: virtual.height, width: 0 } : undefined,
  })
  const requestedRowFocus = useRef<string | null>(null)
  function focusRenderedRow(id: string) {
    const element = Array.from(scrollRef.current?.querySelectorAll<HTMLTableRowElement>(':scope > table > tbody > tr[data-row-id]') ?? [])
      .find(row => row.dataset.rowId === id)
    if (!element) return
    requestedRowFocus.current = null
    element.focus()
  }
  useImperativeHandle(ref, () => ({
    focusRow(id) {
      requestedRowFocus.current = null
      if (state.kind !== 'ready') return
      const index = visibleRows.findIndex(row => row.id === id)
      if (index < 0) return
      requestedRowFocus.current = id
      if (virtualEnabled) virtualizer.scrollToIndex(index, { align: 'auto' })
      focusRenderedRow(id)
    },
  }))
  useEffect(() => {
    if (requestedRowFocus.current === null) return
    if (state.kind !== 'ready' || !visibleRows.some(row => row.id === requestedRowFocus.current)) {
      requestedRowFocus.current = null
      return
    }
    focusRenderedRow(requestedRowFocus.current)
  })

  const [localRowId, setLocalRowId] = useState<string | null>(null)
  const activeRowId = selectedRowId === undefined && keyboardNavigation ? localRowId : selectedRowId
  const selectableRows = keyboardNavigation ? visibleRows.filter(row => !row.getIsGrouped()) : []
  const activeRowRef = useRef<HTMLTableRowElement>(null)
  const pendingRowFocus = useRef<{ id: string; source: HTMLTableRowElement } | null>(null)
  const setActiveRowRef = useCallback((element: HTMLTableRowElement | null) => {
    activeRowRef.current = element
    const pending = pendingRowFocus.current
    if (!element || !pending || element.dataset.keyboardRowId !== pending.id) return
    pendingRowFocus.current = null
    const { activeElement, body } = element.ownerDocument
    if (activeElement !== pending.source && !(virtualEnabled && !pending.source.isConnected && activeElement === body)) return
    element.focus({ preventScroll: true })
    if (virtualEnabled) element.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }, [virtualEnabled])
  const openRow = (id: string) => {
    const row = table.getRow(id)
    if (row && !row.getIsGrouped()) onRowClick?.(row.original)
  }
  function getFocusedRow(element: Element | null | undefined) {
    if (element instanceof HTMLTableRowElement && element.dataset.keyboardRowId !== undefined &&
      element.closest('table')?.parentElement === scrollRef.current) return element
  }

  useListHotkeys({
    ids: selectableRows.map(row => row.id),
    selectedId: activeRowId,
    getFocusedId: (element) => getFocusedRow(element)?.dataset.keyboardRowId,
    onSelect: (id) => {
      const focused = getFocusedRow(scrollRef.current?.ownerDocument.activeElement)
      pendingRowFocus.current = focused ? { id, source: focused } : null
      setLocalRowId(id)
      const row = table.getRow(id)
      if (row) onRowSelect?.(row.original)
    },
    onOpen: onRowClick && openRow,
    onClear: onClearSelection && (() => {
      pendingRowFocus.current = null
      setLocalRowId(null)
      onClearSelection()
    }),
    enabled: keyboardNavigation && state.kind === 'ready',
    scopeRef: scrollRef,
  })
  const activeIndex = keyboardNavigation ? visibleRows.findIndex(row => row.id === activeRowId) : -1
  useEffect(() => {
    if (activeIndex < 0 || state.kind !== 'ready') return
    if (virtualEnabled) virtualizer.scrollToIndex(activeIndex, { align: 'auto' })
    else activeRowRef.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }, [activeRowId, activeIndex, state.kind, virtualEnabled, virtualizer])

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
      aria-busy={busy || undefined}
      role="region"
      aria-label={label}
      tabIndex={0}
      className={cn(
        'ui-scroll-edges relative max-w-full overscroll-x-contain focus-visible:outline-2 focus-visible:outline-focus',
        sticky || virtualEnabled ? 'overflow-auto' : 'overflow-x-auto',
        sticky && !virtualEnabled && 'max-h-[min(60vh,32rem)]',
        embedded ? 'focus-visible:-outline-offset-2' : 'rounded-lg border border-line bg-panel focus-visible:outline-offset-2',
      )}
      style={virtualEnabled ? { height: virtual.height } : undefined}
    >
      <Table
        className={enableColumnResizing ? 'min-w-0 table-fixed' : undefined}
        style={enableColumnResizing ? { width: dataWidth + spareWidth + trailingWidth, minWidth: '100%' } : { minWidth: '100%' }}
        aria-label={label}
        aria-busy={state.kind === 'loading'}
        aria-rowcount={virtualEnabled ? visibleRows.length + headers.length : undefined}
      >
        {enableColumnResizing && (
          <colgroup>
            {leafColumns.map(column => (
              <col key={column.id} style={{ width: columnWidth(column) }} />
            ))}
            {showChevron && <col style={{ width: chevronWidth }} />}
          </colgroup>
        )}
        <TableHeader className={stickyHeader ? 'sticky top-0 z-10 bg-panel2' : undefined}>
          {headers.map((group, index) => (
            <TableRow key={group.id}>
              {group.headers.map((header) => {
                const sort = header.column.getIsSorted()
                const label = flexRender(header.column.columnDef.header, header.getContext())
                const SortIcon = sort === 'asc' ? ArrowUp : sort === 'desc' ? ArrowDown : ChevronsUpDown
                const resizable = enableColumnResizing && !header.isPlaceholder && header.subHeaders.length === 0 && header.column.getCanResize()
                const width = columnWidth(header.column)
                const fillWidth = header.column === lastColumn ? viewportWidth - dataWidth + header.column.getSize() - trailingWidth : 0
                const minWidth = Math.max(header.column.columnDef.minSize ?? 20, fillWidth)
                const maxWidth = Math.max(header.column.columnDef.maxSize ?? Number.MAX_SAFE_INTEGER, minWidth)
                const resizeDisabled = minWidth === maxWidth
                const startResize = (event: MouseEvent | TouchEvent) => {
                  if (resizeDisabled || ('touches' in event && event.touches.length > 1)) return
                  header.getResizeHandler(event.currentTarget.ownerDocument)(event)
                  if (header.column === lastColumn && spareWidth > 0) {
                    // Use the rendered width as the drag origin for the stretched column.
                    table.setColumnResizing(previous => ({
                      ...previous, startSize: width, columnSizingStart: [[header.column.id, width]],
                    }))
                  }
                }
                const heading = header.isPlaceholder ? null : header.column.getCanSort() ? (
                  <Button variant="ghost" size="sm" onClick={() => header.column.toggleSorting()}
                    className={cn(headingText, enableColumnResizing && 'min-w-[24px] flex-1 justify-start gap-1 px-1 focus-visible:-outline-offset-2')}>
                    {enableColumnResizing ? <span className="truncate" title={typeof label === 'string' ? label : undefined}>{label}</span> : label}
                    <SortIcon className="size-3.5 shrink-0" aria-hidden="true" />
                  </Button>
                ) : enableColumnResizing ? <span className="min-w-0 flex-1 truncate px-1">{label}</span> : label
                return (
                  <TableHead
                    key={header.id}
                    className={cn(headingText, stickyHeader && 'bg-panel2', density === 'comfortable' && 'h-11 px-4', enableColumnResizing && 'p-0')}
                    colSpan={header.colSpan}
                    scope={header.colSpan > 1 ? 'colgroup' : 'col'}
                    aria-sort={sort === 'asc' ? 'ascending' : sort === 'desc' ? 'descending' : undefined}
                  >
                    {enableColumnResizing ? (
                      <div className="flex min-w-0 items-center">
                        {heading}
                        {resizable && (
                          <div
                            role="separator" aria-orientation="vertical" tabIndex={0}
                            aria-label={t('resizeColumn', { column: typeof label === 'string' ? label : header.column.id })}
                            aria-valuemin={minWidth} aria-valuemax={maxWidth} aria-valuenow={width}
                            aria-disabled={resizeDisabled || undefined}
                            className={cn(
                              "ui-table-resize-handle grid min-h-6 w-6 shrink-0 touch-none place-items-center focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus",
                              !resizeDisabled && 'cursor-col-resize',
                            )}
                            onMouseDown={startResize}
                            onTouchStart={startResize}
                            onKeyDown={event => {
                              if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
                              event.preventDefault()
                              const direction = getComputedStyle(event.currentTarget).direction === 'rtl' ? -1 : 1
                              const delta = (event.key === 'ArrowLeft' ? -8 : 8) * direction
                              const nextWidth = Math.min(maxWidth, Math.max(minWidth, width + delta))
                              if (nextWidth !== width) table.setColumnSizing(previous => ({ ...previous, [header.column.id]: nextWidth }))
                            }}
                            onDoubleClick={() => { if (!resizeDisabled) header.column.resetSize() }}
                          >
                            <span className="h-4 w-0.5 rounded bg-line-strong" />
                          </div>
                        )}
                      </div>
                    ) : heading}
                  </TableHead>
                )
              })}
              {showChevron && index === 0 && (
                <TableHead aria-hidden="true" rowSpan={headers.length} className="w-7 px-1.5" />
              )}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody className={cn('transition-opacity ui-motion-reduce:transition-none', busy && 'opacity-60')}>
          {state.kind === 'loading' ? (
            <TableRow>
              <TableCell colSpan={span} className={cellSizing}>
                <span role="status" className="sr-only">{t('loadingData')}</span>
                <Skeleton aria-hidden="true" className="my-2 h-5 w-full" />
              </TableCell>
            </TableRow>
          ) : showChevron && !visibleRows.length ? (
            <TableRow><TableCell colSpan={span} className="p-0">{emptyContent}</TableCell></TableRow>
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
                    className={cn(
                      grouped ? 'bg-panel2' : showChevron && 'group/row',
                      ref && 'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus',
                    )}
                    data-row-id={ref ? row.id : undefined}
                    data-keyboard-row-id={keyboardNavigation && !grouped ? row.id : undefined}
                    rowRef={keyboardNavigation && activeRowId === row.id ? setActiveRowRef : undefined}
                    interaction={!grouped && (onRowClick || keyboardNavigation) ? 'selectable' : 'static'}
                    onClick={!grouped && (onRowClick || keyboardNavigation) ? (event) => {
                      const { currentTarget, target } = event
                      if (event.defaultPrevented || !(target instanceof Node) || !currentTarget.contains(target)) return
                      // TableRow activates focused rows via a synthetic click for Enter and Space.
                      if (target !== currentTarget || event.detail !== 0) {
                        const selection = currentTarget.ownerDocument.getSelection()
                        if (selection?.toString() && Array.from({ length: selection.rangeCount }, (_, index) =>
                          selection.getRangeAt(index)).some(range => range.intersectsNode(currentTarget))) return
                      }
                      if (keyboardNavigation) {
                        pendingRowFocus.current = null
                        setLocalRowId(row.id)
                        onRowSelect?.(row.original)
                      }
                      onRowClick?.(row.original)
                    } : undefined}
                    tabIndex={(keyboardNavigation && !grouped) || (ref && (grouped || !onRowClick)) ? -1 : undefined}
                    selected={!grouped && activeRowId !== undefined ? row.id === activeRowId : undefined}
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
                        className={cn(cellSizing, enableColumnResizing && 'overflow-hidden')}
                        overflow={virtualEnabled ? 'nowrap' : 'wrap'}
                        style={rowStyle}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </TableCell>
                    ))}
                    {showChevron && !grouped && (
                      <TableCell aria-hidden="true" className="w-7 px-1.5 text-right" style={rowStyle}>
                        <ChevronRight aria-hidden="true" className="ms-auto size-3.5 text-faint transition-colors group-hover/row:text-muted ui-motion-reduce:transition-none" />
                      </TableCell>
                    )}
                  </TableRow>
                )
              })}
              {paddingEnd > 0 && <tr aria-hidden="true"><td colSpan={span} style={{ height: paddingEnd }} /></tr>}
            </>
          )}
        </TableBody>
      </Table>
      {state.kind === 'ready' && !visibleRows.length && !showChevron && emptyContent}
    </div>
  )
}) as <T extends RowData>(props: DataTableProps<T> & RefAttributes<DataTableHandle>) => ReactElement
