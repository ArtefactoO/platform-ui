import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { Button } from './button'
import { cn } from './cn'
import { IconButton } from './icon-button'
import { ArrowLeft, ArrowRight, Check, X } from './icons'
import { useReducedMotion } from './motion'
import { ModalToastTarget, preventToastDismissal } from './modal-toast'

const TRACKING_WINDOW_MS = 500
const TRACKING_LIMIT_MS = 1000
const STEP_TRANSITION_MS = 220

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

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(min, max), Math.max(min, value))
}

function positionTour(card: HTMLElement, rect: DOMRect, borderRadius: string, layers: NodeListOf<SVGRectElement>, placement: OnboardingStep['placement']) {
  const { clientWidth: width, clientHeight: height } = document.documentElement
  const gap = 16
  const margin = 12
  const left = clamp(rect.left - 7, 0, width)
  const right = clamp(rect.right + 7, left, width)
  const top = clamp(rect.top - 7, 0, height)
  const bottom = clamp(rect.bottom + 7, top, height)
  const parsedRadius = Number.parseFloat(borderRadius)
  const radius = borderRadius.split(/\s/)[0].endsWith('%') ? parsedRadius * Math.min(rect.width, rect.height) / 100 : parsedRadius
  const corner = Number.isFinite(radius) ? clamp(radius + 4, 8, 14) : 10
  for (const layer of layers) {
    const inset = Number(layer.dataset.tourInset)
    layer.setAttribute('x', String(left + inset))
    layer.setAttribute('y', String(top + inset))
    layer.setAttribute('width', String(Math.max(0, right - left - 2 * inset)))
    layer.setAttribute('height', String(Math.max(0, bottom - top - 2 * inset)))
    layer.setAttribute('rx', String(corner - inset))
  }

  const { offsetWidth: cardWidth, offsetHeight: cardHeight } = card
  const centerX = (rect.left + rect.right - cardWidth) / 2
  const centerY = (rect.top + rect.bottom - cardHeight) / 2
  const placements = {
    bottom: [centerX, bottom + gap, bottom + gap + cardHeight <= height - margin],
    top: [centerX, top - gap - cardHeight, top - gap - cardHeight >= margin],
    right: [right + gap, centerY, right + gap + cardWidth <= width - margin],
    left: [left - gap - cardWidth, centerY, left - gap - cardWidth >= margin],
  } as const
  const sides = ['bottom', 'top', 'right', 'left'] as const
  const preferred = placement && placement !== 'auto' ? placement : 'bottom'
  const side = placements[preferred][2] ? preferred : sides.find(side => placements[side][2]) ?? preferred
  const [x, y] = placements[side]
  const cardX = clamp(x, margin, width - margin - cardWidth)
  const cardY = clamp(y, margin, height - margin - cardHeight)
  card.style.left = `${cardX}px`
  card.style.top = `${cardY}px`
  card.dataset.placement = side
  const vertical = side === 'top' || side === 'bottom'
  const arrowOffset = vertical ? centerX + cardWidth / 2 - cardX : centerY + cardHeight / 2 - cardY
  card.style.setProperty('--ui-tour-arrow-offset', `${clamp(arrowOffset, 18, (vertical ? cardWidth : cardHeight) - 28)}px`)
  const separated = {
    bottom: cardY >= bottom, top: cardY + cardHeight <= top,
    right: cardX >= right, left: cardX + cardWidth <= left,
  }
  card.toggleAttribute('data-tour-arrow', right > left && bottom > top && separated[side])
}

interface OnboardingTourViewProps extends OnboardingTourProps {
  handoffFromSetup?: boolean
}

export function OnboardingTour({ open, item, onFinish, onDismissAll, handoffFromSetup }: OnboardingTourViewProps) {
  return open ? <TourRun key={item.id} item={item} onFinish={onFinish} onDismissAll={onDismissAll} handoffFromSetup={handoffFromSetup} /> : null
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

function TourRun({ item, onFinish, onDismissAll, handoffFromSetup }: Omit<OnboardingTourViewProps, 'open'>) {
  const { t } = useUIStrings()
  const id = useId()
  const maskId = `${id}-mask`
  const filterId = `${id}-glow`
  const reducedMotion = useReducedMotion()
  const latest = useRef({ item, onFinish, reducedMotion })
  latest.current = { item, onFinish, reducedMotion }
  const candidates = useRef<string[] | null>(null)
  const [request, setRequest] = useState<StepRequest>({ direction: 1 })
  const [resolved, setResolved] = useState<ResolvedStep | null>(null)
  const card = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const overlay = useRef<SVGSVGElement>(null)
  const positionedStep = useRef<{ panel: HTMLDivElement; id: string } | null>(null)
  const returnFocus = useRef<HTMLElement | null>(null)

  useEffect(() => {
    let cancelled = false
    let resume: (() => void) | undefined
    let frame = requestAnimationFrame(async () => {
      if (request.id === undefined && document.activeElement instanceof HTMLElement &&
        !card.current?.contains(document.activeElement)) {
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
          const container = target.closest<HTMLElement>('dialog[open], :is([role="dialog"], [role="alertdialog"])[aria-modal="true"]:not([data-state="closed"])') ?? undefined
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
  const hasStep = step !== undefined
  useEffect(() => {
    if (!hasStep || !resolved || !card.current || !overlay.current) return
    const panel = card.current
    const surface = overlay.current
    const layers = surface.querySelectorAll<SVGRectElement>('[data-tour-inset]')
    const target = resolved.target
    const previousStep = positionedStep.current
    const moving = !reducedMotion && previousStep?.panel === panel && previousStep.id !== resolved.id
    const stopTransition = () => {
      panel.removeAttribute('data-tour-moving')
      surface.removeAttribute('data-tour-moving')
    }
    const timer = moving ? window.setTimeout(stopTransition, STEP_TRANSITION_MS) : undefined
    if (moving) {
      panel.setAttribute('data-tour-moving', '')
      surface.setAttribute('data-tour-moving', '')
    }
    let finished = false
    const update = () => {
      if (isVisibleTarget(target)) {
        const rect = target.getBoundingClientRect()
        positionTour(panel, rect, getComputedStyle(target).borderRadius, layers, placement)
        panel.setAttribute('data-tour-positioned', '')
        positionedStep.current = { panel, id: resolved.id }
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
      window.clearTimeout(timer)
      stopTransition()
      observer?.disconnect()
      mutations.disconnect()
      window.removeEventListener('resize', schedule)
      window.removeEventListener('scroll', schedule, true)
      document.removeEventListener('transitionend', onMotionEnd, true)
      document.removeEventListener('animationend', onMotionEnd, true)
    }
  }, [resolved, placement, request, reducedMotion, hasStep])
  useEffect(() => {
    if (resolved) title.current?.focus({ preventScroll: true })
  }, [resolved])

  // During a setup handoff the scrim and focus trap stay mounted until the first step is ready.
  if (!step && !handoffFromSetup) return null
  const index = step ? candidates.current?.indexOf(step.id) ?? -1 : -1
  const total = candidates.current?.length ?? 0
  const spotlight = item.kind === 'spotlight'
  const last = index === total - 1
  const NextIcon = spotlight || last ? Check : ArrowRight
  const finish = () => onFinish('completed')
  function move(direction: number) {
    const id = candidates.current?.[index + direction]
    if (id !== undefined) setRequest({ id, direction })
    else if (direction > 0) finish()
  }

  return (
    <DialogPrimitive.Root open onOpenChange={open => { if (!open) finish() }}>
      <DialogPrimitive.Portal container={resolved?.container}>
        <svg ref={overlay} aria-hidden="true" data-slot="onboarding-tour-overlay" className="pointer-events-none fixed inset-0 z-[80] size-full">
          <defs>
            <mask id={maskId} x="0" y="0" width="100%" height="100%" maskUnits="userSpaceOnUse">
              <rect width="100%" height="100%" fill="white" />
              <rect data-tour-inset="0" fill="black" />
            </mask>
            <filter id={filterId} x="-100%" y="-100%" width="300%" height="300%">
              <feGaussianBlur stdDeviation="3.5" result="glow" />
              <feMerge><feMergeNode in="glow" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          <rect data-slot="onboarding-tour-scrim" width="100%" height="100%" mask={`url(#${maskId})`} />
          <rect data-slot="onboarding-tour-halo" data-tour-inset="-1" fill="none" strokeWidth="7" />
          <rect data-slot="onboarding-tour-ring" data-tour-inset="0" fill="none" strokeWidth="2" filter={`url(#${filterId})`} />
          <rect data-slot="onboarding-tour-inner" data-tour-inset="1" fill="none" strokeWidth="1" />
        </svg>
        <DialogPrimitive.Content
          ref={card}
          aria-modal="true"
          {...(!step ? { 'aria-describedby': undefined } : {})}
          aria-busy={!step || undefined}
          data-slot={step ? 'onboarding-tour' : 'onboarding-tour-preparing'}
          className={cn(
            'fixed z-[81] focus:outline-none',
            step
              ? 'top-3 left-3 w-[min(22rem,calc(100%-1.5rem))] rounded-xl border bg-panel text-text shadow-[var(--elevation-3)]'
              : 'inset-0',
          )}
          onPointerDownOutside={event => event.preventDefault()}
          onInteractOutside={preventToastDismissal}
          onFocusOutside={preventToastDismissal}
          onOpenAutoFocus={event => {
            event.preventDefault()
            const active = document.activeElement
            if (!step && active instanceof HTMLElement && !card.current?.contains(active)) {
              returnFocus.current = active
            }
            const focusTarget = title.current ?? card.current
            focusTarget?.focus({ preventScroll: true })
          }}
          onCloseAutoFocus={event => {
            event.preventDefault()
            if (card.current?.isConnected) return
            const previous = resolved?.previousFocus ?? resolved?.container ?? returnFocus.current
            const focusTarget = previous?.isConnected ? previous : returnFocus.current
            if (focusTarget?.isConnected) focusTarget.focus({ preventScroll: true })
          }}
          onKeyDown={event => {
            if (!step || spotlight || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
              (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return
            if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable], [role="tab"], [role="combobox"], [role="listbox"]')) return
            event.preventDefault()
            move(event.key === 'ArrowRight' ? 1 : -1)
          }}
        >
          {step && <span data-slot="onboarding-tour-arrow" aria-hidden="true" />}
          {step ? <div className="relative max-h-[calc(100dvh-1.5rem-2px)] overflow-auto overscroll-contain p-4">
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full border border-accent/25 bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent-text">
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
            {!spotlight && total > 1 && (
              <div data-slot="onboarding-tour-progress" aria-hidden="true" className="mt-3 flex gap-1">
                {candidates.current?.map((id, i) => <span key={id} className={cn(
                  'h-[3px] min-w-0 flex-1 rounded-full', i < index ? 'bg-accent/55' : i === index ? 'bg-accent' : 'bg-line-strong',
                )} />)}
              </div>
            )}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              {(onDismissAll || !spotlight) && (
                <Button size="sm" variant="ghost" className="min-h-11 px-1.5" onClick={onDismissAll ?? finish}>
                  {t(onDismissAll ? 'tourDismissAll' : 'setupSkip')}
                </Button>
              )}
              <div className="ml-auto flex items-center gap-2">
                {!spotlight && index > 0 && (
                  <Button size="sm" variant="outline" className="h-8 bg-panel2/60 px-3 text-xs font-medium hover:bg-panel2" onClick={() => move(-1)}>
                    <ArrowLeft aria-hidden="true" className="size-3.5" />
                    {t('back')}
                  </Button>
                )}
                <Button size="sm" variant="primary" className="h-8 px-3.5 text-xs font-semibold" onClick={spotlight ? finish : () => move(1)}>
                  {t(spotlight ? 'tourGotIt' : last ? 'tourDone' : 'tourNext')}
                  <NextIcon aria-hidden="true" className="size-3.5" />
                </Button>
              </div>
            </div>
          </div> : (
            <DialogPrimitive.Title className="sr-only">{t('tourRestart')}</DialogPrimitive.Title>
          )}
          <ModalToastTarget />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
