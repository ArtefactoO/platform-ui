import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { Button } from './button'
import { cn } from './cn'
import { IconButton } from './icon-button'
import { X } from './icons'
import { useReducedMotion } from './motion'

const TRACKING_WINDOW_MS = 500
const TRACKING_LIMIT_MS = 1000

export interface OnboardingStep {
  id: string
  target: string
  title: ReactNode
  description: ReactNode
  placement?: 'top' | 'bottom' | 'left' | 'right' | 'auto'
  beforeShow?: () => void | Promise<void>
}

export interface OnboardingItem {
  id: string
  kind: 'tour' | 'spotlight'
  steps: readonly OnboardingStep[]
  minVersion?: string
  enabled?: boolean
}

export interface OnboardingTourProps {
  open: boolean
  item: OnboardingItem
  onFinish: (result: 'completed' | 'unavailable') => void
  onDismissAll?: () => void
}

function isVisibleTarget(target: Element) {
  return target.isConnected && !target.closest('[hidden], [inert]') && target.getClientRects().length > 0 &&
    !['hidden', 'collapse'].includes(getComputedStyle(target).visibility)
}

function visibleTarget(selector: string): Element | null {
  try {
    for (const target of document.querySelectorAll(selector)) {
      if (isVisibleTarget(target)) return target
    }
    return null
  } catch {
    return null
  }
}

function positionTour(card: HTMLElement, rect: DOMRect, shade: SVGPathElement, ring: SVGRectElement, placement: OnboardingStep['placement']) {
  const { clientWidth: width, clientHeight: height } = document.documentElement
  const gap = 12
  const clamp = (value: number, min: number, max: number) => Math.min(Math.max(min, max), Math.max(min, value))
  const left = clamp(rect.left - 5, 0, width)
  const right = clamp(rect.right + 5, left, width)
  const top = clamp(rect.top - 5, 0, height)
  const bottom = clamp(rect.bottom + 5, top, height)
  shade.setAttribute('d', `M0 0H${width}V${height}H0Z M${left} ${top}H${right}V${bottom}H${left}Z`)
  ring.setAttribute('x', String(left))
  ring.setAttribute('y', String(top))
  ring.setAttribute('width', String(right - left))
  ring.setAttribute('height', String(bottom - top))

  const { offsetWidth: cardWidth, offsetHeight: cardHeight } = card
  const centerX = (left + right - cardWidth) / 2
  const centerY = (top + bottom - cardHeight) / 2
  const placements = {
    bottom: [centerX, bottom + gap, bottom + gap + cardHeight <= height - gap],
    top: [centerX, top - gap - cardHeight, top - gap - cardHeight >= gap],
    right: [right + gap, centerY, right + gap + cardWidth <= width - gap],
    left: [left - gap - cardWidth, centerY, left - gap - cardWidth >= gap],
  } as const
  const preferred = placement && placement !== 'auto' ? placements[placement] : placements.bottom
  const [x, y] = preferred[2] ? preferred : Object.values(placements).find(position => position[2]) ?? preferred
  card.style.left = `${clamp(x, gap, width - gap - cardWidth)}px`
  card.style.top = `${clamp(y, gap, height - gap - cardHeight)}px`
}

export function OnboardingTour({ open, item, onFinish, onDismissAll }: OnboardingTourProps) {
  return open ? <TourRun key={item.id} item={item} onFinish={onFinish} onDismissAll={onDismissAll} /> : null
}

interface StepRequest {
  id?: string
  direction: number
}

interface ResolvedStep {
  id: string
  target: Element
  request: StepRequest
  container?: HTMLElement
  previousFocus?: HTMLElement
}

function TourRun({ item, onFinish, onDismissAll }: Omit<OnboardingTourProps, 'open'>) {
  const { t } = useUIStrings()
  const reducedMotion = useReducedMotion()
  const latest = useRef({ item, onFinish, reducedMotion })
  latest.current = { item, onFinish, reducedMotion }
  const candidates = useRef<string[] | null>(null)
  const [request, setRequest] = useState<StepRequest>({ direction: 1 })
  const [resolved, setResolved] = useState<ResolvedStep | null>(null)
  const card = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const shade = useRef<SVGPathElement>(null)
  const ring = useRef<SVGRectElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)

  useEffect(() => {
    let cancelled = false
    let resume: (() => void) | undefined
    let frame = requestAnimationFrame(async () => {
      if (request.id === undefined && document.activeElement instanceof HTMLElement) {
        returnFocus.current = document.activeElement
      }
      const steps = latest.current.item.steps
      const ids = candidates.current ??= steps.filter(step => step.beforeShow || visibleTarget(step.target)).map(step => step.id)
      let index = request.id === undefined ? 0 : ids.indexOf(request.id)
      while (!cancelled && index >= 0 && index < ids.length) {
        const id = ids[index]
        const step = latest.current.item.steps.find(current => current.id === id)
        let target: Element | null = null
        if (step) {
          try {
            if (step.beforeShow) {
              await step.beforeShow()
              // A state update from beforeShow may commit several frames after the callback returns.
              const deadline = performance.now() + 600
              while (!cancelled) {
                await new Promise<void>(resolve => {
                  resume = resolve
                  frame = requestAnimationFrame(() => {
                    resume = undefined
                    resolve()
                  })
                })
                if (cancelled) return
                target = visibleTarget(step.target)
                if (target || performance.now() >= deadline) break
              }
            } else {
              target = visibleTarget(step.target)
            }
          } catch { /* A step that cannot be prepared is unavailable. */ }
        }
        if (cancelled) return
        if (target) {
          target.scrollIntoView?.({ behavior: latest.current.reducedMotion ? 'auto' : 'smooth', block: 'center', inline: 'nearest' })
          // A modal already owns focus and hides sibling portals. Mount this step inside it.
          const container = target.closest<HTMLElement>('dialog[open], [role="dialog"][aria-modal="true"]:not([data-state="closed"])') ?? undefined
          const focused = document.activeElement
          const previousFocus = focused instanceof HTMLElement && container?.contains(focused) && !card.current?.contains(focused) ? focused : undefined
          setResolved(previous => ({
            id, target, request, container,
            previousFocus: previousFocus ?? (previous?.container === container ? previous?.previousFocus : undefined),
          }))
          return
        }
        ids.splice(index, 1)
        if (request.direction < 0) index--
      }
      if (cancelled) return
      if (request.direction < 0 && request.id !== undefined) {
        setResolved(previous => previous && { ...previous, request })
        return
      }
      latest.current.onFinish(request.id === undefined ? 'unavailable' : 'completed')
    })
    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
      resume?.()
    }
  }, [request])

  const step = item.steps.find(step => step.id === resolved?.id)
  const placement = step?.placement
  useEffect(() => {
    if (!resolved || !card.current || !shade.current || !ring.current) return
    const panel = card.current
    const path = shade.current
    const outline = ring.current
    const target = resolved.target
    let finished = false
    const update = () => {
      if (isVisibleTarget(target)) {
        const rect = target.getBoundingClientRect()
        positionTour(panel, rect, path, outline, placement)
        return rect
      } else if (resolved.request === request && !finished) {
        finished = true
        latest.current.onFinish('completed')
      }
    }
    let previousRect = update()
    let tracking = Boolean(previousRect) && !reducedMotion && resolved.request === request
    const started = performance.now()
    let frame = 0
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(now => {
        frame = 0
        const rect = update()
        if (!tracking || !rect) {
          tracking = false
          return
        }
        const moved = rect.x !== previousRect?.x || rect.y !== previousRect?.y ||
          rect.width !== previousRect?.width || rect.height !== previousRect?.height
        previousRect = rect
        const elapsed = now - started
        tracking = elapsed < TRACKING_WINDOW_MS || (moved && elapsed < TRACKING_LIMIT_MS)
        if (tracking) schedule()
      })
    }
    // A transform moves the anchor without resizing it or scrolling its container.
    if (tracking) schedule()
    const onMotionEnd = (event: Event) => {
      if (event.target instanceof Element && event.target.contains(target)) schedule()
    }
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(schedule)
    observer?.observe(panel)
    observer?.observe(target)
    const mutations = new MutationObserver(records => {
      if (!target.isConnected || (records.some(record => record.target.contains(target)) && !isVisibleTarget(target))) schedule()
    })
    mutations.observe(document.body, {
      subtree: true, childList: true, attributes: true,
      attributeFilter: ['class', 'style', 'hidden', 'inert', 'open', 'data-state'],
    })
    window.addEventListener('resize', schedule)
    window.addEventListener('scroll', schedule, true)
    document.addEventListener('transitionend', onMotionEnd, true)
    document.addEventListener('animationend', onMotionEnd, true)
    return () => {
      cancelAnimationFrame(frame)
      observer?.disconnect()
      mutations.disconnect()
      window.removeEventListener('resize', schedule)
      window.removeEventListener('scroll', schedule, true)
      document.removeEventListener('transitionend', onMotionEnd, true)
      document.removeEventListener('animationend', onMotionEnd, true)
    }
  }, [resolved, placement, request, reducedMotion])
  useEffect(() => {
    if (resolved) title.current?.focus({ preventScroll: true })
  }, [resolved])

  if (!step || !candidates.current) return null
  const index = candidates.current.indexOf(step.id)
  const total = candidates.current.length
  const spotlight = item.kind === 'spotlight'
  const finish = () => onFinish('completed')
  function move(direction: number) {
    const id = candidates.current?.[index + direction]
    if (id !== undefined) setRequest({ id, direction })
    else if (direction > 0) finish()
  }

  return (
    <DialogPrimitive.Root open onOpenChange={open => { if (!open) finish() }}>
      <DialogPrimitive.Portal container={resolved?.container}>
        <svg aria-hidden="true" className="pointer-events-none fixed inset-0 z-[80] size-full">
          <path ref={shade} fillRule="evenodd" className="fill-black/60" />
          <rect ref={ring} rx="5" className="fill-none stroke-focus stroke-2" />
        </svg>
        <DialogPrimitive.Content
          ref={card}
          aria-modal="true"
          data-slot="onboarding-tour"
          className="fixed top-3 left-3 z-[81] max-h-[calc(100dvh-1.5rem)] w-[min(21rem,calc(100%-1.5rem))] overflow-auto overscroll-contain rounded-lg border border-line bg-panel p-4 text-text shadow-[var(--elevation-3)] focus:outline-none"
          onPointerDownOutside={event => event.preventDefault()}
          onOpenAutoFocus={event => {
            event.preventDefault()
            title.current?.focus({ preventScroll: true })
          }}
          onCloseAutoFocus={event => {
            event.preventDefault()
            if (card.current?.isConnected) return
            const previous = resolved?.previousFocus ?? resolved?.container ?? returnFocus.current
            const focusTarget = previous?.isConnected ? previous : returnFocus.current
            if (focusTarget?.isConnected) focusTarget.focus({ preventScroll: true })
          }}
          onKeyDown={event => {
            if (spotlight || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
              (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return
            if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable], [role="tab"], [role="combobox"], [role="listbox"]')) return
            event.preventDefault()
            move(event.key === 'ArrowRight' ? 1 : -1)
          }}
        >
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-accent-text">
              {spotlight ? t('tourNew') : t('tourStep', { step: index + 1, total })}
            </span>
            {!spotlight && <IconButton compact label={t('close')} icon={<X aria-hidden="true" className="size-4" />} onClick={finish} />}
          </div>
          <DialogPrimitive.Title ref={title} tabIndex={-1} className="text-sm font-semibold [overflow-wrap:anywhere] focus:outline-none">
            {step.title}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description asChild>
            <div className="mt-1 text-sm text-muted [overflow-wrap:anywhere]">{step.description}</div>
          </DialogPrimitive.Description>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
            {onDismissAll ? (
              <Button size="sm" variant="ghost" className="min-h-11 px-1.5" onClick={onDismissAll}>
                {t('tourDismissAll')}
              </Button>
            ) : !spotlight && (
              <span aria-hidden="true" className="flex flex-wrap gap-1">
                {candidates.current.map((id, i) => <span key={id} className={cn('h-1.5 rounded-full', i === index ? 'w-3 bg-accent' : 'w-1.5 bg-line-strong')} />)}
              </span>
            )}
            <div className="ml-auto flex flex-wrap justify-end gap-1">
              {!spotlight && <Button size="sm" variant="ghost" onClick={index > 0 ? () => move(-1) : finish}>
                {index > 0 ? t('back') : t('setupSkip')}
              </Button>}
              <Button size="sm" onClick={spotlight ? finish : () => move(1)}>
                {spotlight ? t('tourGotIt') : index === total - 1 ? t('tourDone') : t('tourNext')}
              </Button>
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
