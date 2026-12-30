import { useCallback, useLayoutEffect, useRef, useState, type ReactNode, type RefCallback } from 'react'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { cn } from './cn'
import { SearchInput } from './search-input'
import { SelectionChipGroup } from './selection-chip-group'
import { StatusBadge, type StatusTone } from './status-badge'
import { useListHotkeys } from './use-list-hotkeys'

export interface TargetSelectorItem {
  id: string
  name: string
  status: string
  environment?: string
  telemetry?: ReactNode
  detail?: ReactNode
  tone?: StatusTone
}

export interface TargetSelectorProps {
  items: readonly TargetSelectorItem[]
  selectedId?: string | null
  onSelect: (id: string) => void
  children?: ReactNode
  minCardWidth?: number
  maxCardWidth?: number
  gap?: number
  railBreakpoint?: number
  sortByStatus?: boolean
  label?: string
  searchPlaceholder?: string
  emptyMessage?: string
}

const statusTones: readonly StatusTone[] = ['danger', 'warning', 'success', 'neutral']

function statusRank(status: string) {
  switch (status.toLowerCase()) {
    case 'danger': case 'error': case 'offline': case 'degraded': case 'failed': return 0
    case 'warning': return 1
    case 'ok': case 'online': case 'ready': return 2
    default: return 3
  }
}

function TargetOptionContent({ item, rail }: { item: TargetSelectorItem; rail?: boolean }) {
  return (
    <>
      <span className="block truncate font-semibold">{item.name}</span>
      <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted">
        <StatusBadge tone={item.tone ?? statusTones[statusRank(item.status)]} className="max-w-[65%]">
          <span className="truncate">{item.status}</span>
        </StatusBadge>
        {item.environment && <span data-slot="target-environment" className="truncate">{item.environment}</span>}
        {item.telemetry != null && <span className="truncate">{item.telemetry}</span>}
      </span>
      {!rail && item.detail != null && <span data-slot="target-detail" className="block truncate text-xs text-muted">{item.detail}</span>}
    </>
  )
}

const optionClass = 'grid min-w-0 gap-1 rounded-md border border-line bg-panel p-2 text-left text-sm text-text hover:bg-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus aria-pressed:border-accent aria-pressed:bg-selected'
const targetButton = 'button[data-target-id]'

function getTargetId(element: Element | null) {
  return element?.closest<HTMLButtonElement>(targetButton)?.dataset.targetId
}

type TargetRailProps = Pick<TargetSelectorProps, 'items' | 'selectedId' | 'onSelect'> & {
  label: string
  searchPlaceholder: string
  emptyMessage: string
  viewRef: RefCallback<HTMLDivElement>
}

function TargetRail({ items, selectedId, onSelect, label, searchPlaceholder, emptyMessage, viewRef }: TargetRailProps) {
  const { t, locale } = useUIStrings()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const list = useRef<HTMLDivElement>(null)
  const buttons = useRef(new Map<string, HTMLButtonElement>())
  const problems = items.filter(item => statusRank(item.status) <= 1).length
  const environments = [...new Set(items.flatMap(item => item.environment ? [item.environment] : []))]
    .sort((a, b) => a.localeCompare(b, locale))
  const filters = [
    { value: 'all', label: t('all') },
    ...(problems ? [{ value: 'problems', label: t('targetProblems', { count: problems }) }] : []),
    ...environments.map(environment => ({ value: `environment:${environment}`, label: environment })),
  ]
  const currentFilter = filters.some(option => option.value === filter) ? filter : 'all'
  const needle = query.trim().toLocaleLowerCase(locale)
  const filtered = items.filter(item => (
    (currentFilter === 'all' || (currentFilter === 'problems' ? statusRank(item.status) <= 1 : currentFilter === `environment:${item.environment}`)) &&
    [item.name, item.environment, item.status, item.id].some(value => value?.toLocaleLowerCase(locale).includes(needle))
  ))
  const ids = filtered.map(item => item.id)
  const tabStop = selectedId != null && ids.includes(selectedId) ? selectedId : ids[0]

  useListHotkeys({ ids, selectedId, scopeRef: list, getFocusedId: getTargetId, onSelect: id => {
    onSelect(id)
    const button = buttons.current.get(id)
    button?.focus({ preventScroll: true })
    button?.scrollIntoView?.({ block: 'nearest' })
  } })

  return (
    <div ref={viewRef} data-slot="target-rail" role="group" aria-label={label} className="grid min-w-0 gap-2 rounded-lg border border-line bg-panel p-2">
      <div className="flex min-w-0 items-center gap-2">
        <SearchInput className="min-w-0 flex-1" value={query} onChange={setQuery} placeholder={searchPlaceholder} ariaLabel={searchPlaceholder} />
        <span aria-hidden="true" className="shrink-0 text-xs tabular-nums text-muted">{filtered.length}/{items.length}</span>
      </div>
      <SelectionChipGroup mode="single" accessibleLabel={t('targetFilters')} options={filters} value={currentFilter} onChange={setFilter} responsive={false} />
      <div ref={list} data-slot="target-rail-list" className="grid max-h-[20rem] min-w-0 gap-1 overflow-y-auto overscroll-contain">
        {filtered.map(item => (
          <button key={item.id} ref={node => { if (node) buttons.current.set(item.id, node); else buttons.current.delete(item.id) }}
            type="button" data-target-id={item.id} className={cn(optionClass, 'min-h-11 border-l-[3px] aria-pressed:border-l-accent')}
            aria-pressed={item.id === selectedId} tabIndex={item.id === tabStop ? 0 : -1} onClick={() => onSelect(item.id)}>
            <TargetOptionContent item={item} rail />
          </button>
        ))}
      </div>
      <div role="status" className="text-xs text-muted">
        {filtered.length === 0 ? emptyMessage : t('targetCount', { count: filtered.length, total: items.length })}
      </div>
    </div>
  )
}

export function TargetSelector({
  items, selectedId, onSelect, children, minCardWidth = 185, maxCardWidth = 360, gap = 10,
  railBreakpoint = 560, sortByStatus = true, label, searchPlaceholder, emptyMessage,
}: TargetSelectorProps) {
  const { t, locale } = useUIStrings()
  const container = useRef<HTMLDivElement>(null)
  const view = useRef<HTMLDivElement | null>(null)
  const focusedTarget = useRef<string | undefined>(undefined)
  const [width, setWidth] = useState(0)

  const setView = useCallback((element: HTMLDivElement | null) => {
    // Capture focus while the previous view is still attached.
    if (!element && view.current) {
      const focused = view.current.ownerDocument.activeElement
      focusedTarget.current = view.current.contains(focused) ? getTargetId(focused) : undefined
    }
    view.current = element
  }, [])

  useLayoutEffect(() => {
    const element = container.current
    if (!element) return
    setWidth(element.getBoundingClientRect().width)
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const sorted = sortByStatus
    ? [...items].sort((a, b) => statusRank(a.status) - statusRank(b.status) || a.name.localeCompare(b.name, locale))
    : items
  const cards = width >= railBreakpoint && items.length <= Math.max(1, Math.floor((width + gap) / (minCardWidth + gap)))
  useLayoutEffect(() => {
    const id = focusedTarget.current
    focusedTarget.current = undefined
    const element = view.current
    if (id === undefined || !element || element.ownerDocument.activeElement !== element.ownerDocument.body) return
    const button = Array.from(element.querySelectorAll<HTMLButtonElement>(targetButton))
      .find(button => button.dataset.targetId === id)
    button?.focus({ preventScroll: true })
    button?.scrollIntoView?.({ block: 'nearest' })
  }, [cards])
  const resolvedLabel = label ?? t('targets')
  const resolvedEmpty = emptyMessage ?? t('targetEmpty')

  return (
    <div ref={container} data-slot="target-selector" className="min-w-0 @container/targets">
      <div className={cn('grid min-w-0', children != null && 'gap-3', !cards && children != null && '@min-[768px]/targets:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] @min-[768px]/targets:items-start')}>
        {cards ? (
          <div ref={setView} data-slot="target-cards" role="group" aria-label={resolvedLabel} className="flex flex-nowrap" style={{ gap }}>
            {sorted.map(item => (
              <div key={item.id} data-slot="target-card" className="flex @container" style={{ flex: `1 1 ${maxCardWidth}px`, minWidth: minCardWidth, maxWidth: maxCardWidth }}>
                <button type="button" data-target-id={item.id} className={cn(optionClass, 'w-full content-start')} aria-pressed={item.id === selectedId} onClick={() => onSelect(item.id)}>
                  <TargetOptionContent item={item} />
                </button>
              </div>
            ))}
            {sorted.length === 0 && <div role="status" className="text-sm text-muted">{resolvedEmpty}</div>}
          </div>
        ) : (
          <TargetRail viewRef={setView} items={sorted} selectedId={selectedId} onSelect={onSelect} label={resolvedLabel}
            searchPlaceholder={searchPlaceholder ?? t('targetSearch')} emptyMessage={resolvedEmpty} />
        )}
        {children != null && <div className="min-w-0">{children}</div>}
      </div>
    </div>
  )
}
