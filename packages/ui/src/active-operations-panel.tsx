import { Skeleton } from '@heroui/react/skeleton'
import { Component, createRef, type ReactNode } from 'react'
import { cn } from './cn'
import { isReducedMotion, subscribeMotionPreference } from './motion-preference'

export interface ActiveOperationsPanelProps<T> {
  title: ReactNode
  items: readonly T[]
  getItemId: (item: T) => string
  renderItem: (item: T) => ReactNode
  emptyMessage?: ReactNode
  loading?: boolean
  count?: number
  scrollClassName?: string
  className?: string
  onFocusMissing?: (id: string) => void
}

const rowSelector = '[data-operation-id], [data-row-id], [data-keyboard-row-id]'
const rowId = (row: HTMLElement) => row.dataset.operationId ?? row.dataset.rowId ?? row.dataset.keyboardRowId
const rowsIn = (scope: HTMLElement) => Array.from(scope.querySelectorAll<HTMLElement>(rowSelector))
const entryOffset = 6
const entryTiming = { duration: 210, easing: 'cubic-bezier(.16, 1, .3, 1)' }

function scrollContainer(scope: HTMLElement) {
  for (let node: HTMLElement | null = scope; node; node = node.parentElement) {
    if (/^(auto|scroll|overlay)$/.test(getComputedStyle(node).overflowY)) return node
  }
  return scope.ownerDocument.scrollingElement
}

function revealFocus(target: HTMLElement, entering: boolean) {
  const head = target.closest('table')?.tHead
  const headerStyle = head && !head.contains(target) ? getComputedStyle(head) : undefined
  const stickyTop = head && headerStyle?.position === 'sticky' && headerStyle.top !== 'auto'
    ? head.getBoundingClientRect().height + (parseFloat(headerStyle.top) || 0)
    : 0
  // Leave room for the sticky header and the incoming row's initial offset.
  const margins = [
    { property: 'scroll-margin-top', inset: stickyTop },
    { property: 'scroll-margin-bottom', inset: entering ? entryOffset : 0 },
  ]
  const { style } = target
  const restore = margins.filter(({ inset }) => inset > 0).map(({ property, inset }) => {
    const value = style.getPropertyValue(property)
    const priority = style.getPropertyPriority(property)
    const current = parseFloat(getComputedStyle(target).getPropertyValue(property)) || 0
    style.setProperty(property, Math.max(inset, current) + 'px')
    return () => {
      if (value) style.setProperty(property, value, priority)
      else style.removeProperty(property)
    }
  })
  try {
    target.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
  } finally {
    for (const reset of restore) reset()
  }
}

type Snapshot = {
  scope: HTMLElement
  entered: Set<string>
  scroll: Element | null
  anchor?: { row: HTMLElement; top: number }
  focus?: { id: string; element: HTMLElement; key?: string }
}

export class ActiveOperationsPanel<T> extends Component<ActiveOperationsPanelProps<T>, object, Snapshot | null> {
  private panel = createRef<HTMLElement>()
  private heading = createRef<HTMLElement>()
  private list = createRef<HTMLUListElement>()
  private animations = new Set<Animation>()
  private unsubscribe?: () => void

  componentDidMount() {
    this.unsubscribe = subscribeMotionPreference(() => {
      if (isReducedMotion()) this.cancelAnimations()
    })
  }

  componentWillUnmount() {
    this.unsubscribe?.()
    this.cancelAnimations()
  }

  private cancelAnimations() {
    for (const animation of this.animations) animation.cancel()
    this.animations.clear()
  }

  // Capture before React changes either the panel or the adjacent queue.
  getSnapshotBeforeUpdate(previous: ActiveOperationsPanelProps<T>): Snapshot | null {
    const panel = this.panel.current
    const scope = panel?.closest<HTMLElement>('[data-operation-scope]') ?? panel?.parentElement
    if (!scope) return null
    const before = new Set(previous.items.map(previous.getItemId))
    const after = new Set(this.props.items.map(this.props.getItemId))
    const entered = new Set([...after].filter(id => !before.has(id)))
    const moved = new Set([...entered, ...[...before].filter(id => !after.has(id))])
    if (!moved.size) return null

    const doc = scope.ownerDocument
    const active = doc.activeElement
    const focusedRow = active?.closest<HTMLElement>(rowSelector)
    const id = focusedRow && scope.contains(focusedRow) ? rowId(focusedRow) : undefined
    const focus = id !== undefined && active instanceof HTMLElement
      ? { id, element: active, key: active.dataset.operationFocus }
      : undefined

    const scroll = scrollContainer(scope)
    let anchor: Snapshot['anchor']
    if (scroll && scroll.scrollTop > 0) {
      const bounds = scroll === doc.scrollingElement
        ? { top: 0, bottom: doc.documentElement.clientHeight }
        : scroll.getBoundingClientRect()
      for (const row of rowsIn(scope)) {
        if (moved.has(rowId(row) ?? '')) continue
        const { top, bottom } = row.getBoundingClientRect()
        if (bottom > bounds.top && top < bounds.bottom) {
          anchor = { row, top }
          break
        }
      }
    }
    return { scope, entered, scroll, anchor, focus }
  }

  componentDidUpdate(_previous: ActiveOperationsPanelProps<T>, _state: object, snapshot: Snapshot | null) {
    const panel = this.panel.current
    if (!snapshot || !panel) return
    const { scope, entered, scroll, anchor, focus } = snapshot

    const doc = scope.ownerDocument
    const animated = !isReducedMotion()
    if (focus && doc.activeElement === doc.body) {
      const row = rowsIn(scope).find(candidate => rowId(candidate) === focus.id)
      const target = focus.element.isConnected ? focus.element : focus.key === undefined ? row
        : Array.from(row?.querySelectorAll<HTMLElement>('[data-operation-focus]') ?? [])
          .find(candidate => candidate.dataset.operationFocus === focus.key) ?? row
      target?.focus({ preventScroll: true })
      const missing = doc.activeElement === doc.body
      const heading = this.heading.current
      if (missing) heading?.focus({ preventScroll: true })
      const restored = doc.activeElement
      if (restored instanceof HTMLElement && (restored === target || restored === heading)) {
        const entering = animated && entered.has(focus.id) && Boolean(restored.closest('[data-slot="active-operation-content"]'))
        revealFocus(restored, entering)
      }
      if (missing) this.props.onFocusMissing?.(focus.id)
    } else if (anchor && scroll && anchor.row.isConnected) {
      scroll.scrollTop += anchor.row.getBoundingClientRect().top - anchor.top
    }

    if (animated && this.list.current) {
      for (const row of this.list.current.children) {
        if (!(row instanceof HTMLElement) || !entered.has(row.dataset.operationId ?? '')) continue
        this.animate(row.firstElementChild, [{ transform: 'translateY(' + entryOffset + 'px)' }, { transform: 'none' }])
        for (const fill of row.querySelectorAll('[data-slot="stage-progress-fill"]')) {
          this.animate(fill, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }])
        }
      }
    }
  }

  private animate(element: Element | null, frames: Keyframe[]) {
    const animation = element?.animate?.(frames, entryTiming)
    if (!animation) return
    this.animations.add(animation)
    const forget = () => this.animations.delete(animation)
    void animation.finished.then(forget, forget)
  }

  render() {
    const { title, items, getItemId, renderItem, emptyMessage, loading, count = items.length, scrollClassName, className } = this.props
    return (
      <section ref={this.panel} data-slot="active-operations-panel" aria-busy={loading}
        aria-label={typeof title === 'string' ? title : undefined}
        className={cn('min-w-0 rounded-md border border-line bg-panel p-3', className)}>
        <header ref={this.heading} tabIndex={-1} data-slot="active-operations-heading"
          className="flex items-baseline gap-1.5 rounded-sm text-sm font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus">
          {title} <span className="text-muted tabular-nums">({count})</span>
        </header>
        <div className={scrollClassName}>
          <ul ref={this.list} className="divide-y divide-line">
            {items.map(item => {
              const id = getItemId(item)
              return (
                <li key={id} data-operation-id={id} tabIndex={-1}
                  className="focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus">
                  <div data-slot="active-operation-content" className="py-2">{renderItem(item)}</div>
                </li>
              )
            })}
          </ul>
          {!items.length && (loading
            ? <Skeleton aria-hidden="true" className="mt-2 h-5 w-full" />
            : emptyMessage != null && <div className="pt-2 text-sm text-muted">{emptyMessage}</div>)}
        </div>
      </section>
    )
  }
}
