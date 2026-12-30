import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn } from './cn'
import { modalPopoverContainer, useOverlayLandmark } from './modal-popover-portal'

export type TooltipSide = 'top' | 'right' | 'bottom' | 'left'

export interface TooltipProps {
  content: ReactNode
  /** A render function can forward the description to an existing focus target. */
  children: ReactNode | ((props: { 'aria-describedby'?: string }) => ReactNode)
  side?: TooltipSide
  delay?: number
  disabled?: boolean
  className?: string
  /** Resolves a dedicated portal container on open, inside the modal when applicable. */
  getContainer?: () => HTMLElement | null | undefined
  /** Makes a disabled control's wrapper keyboard reachable for its explanation. */
  disabledTarget?: boolean
  /** Accessible name for a focusable wrapper when the visible child is only a hint target. */
  targetLabel?: string
}

interface Position {
  left: number
  top: number
  side: TooltipSide
}

const VIEWPORT_PADDING = 8
const ANCHOR_GAP = 8

// The pointer event can precede mounting the tooltip, for example when opening a dialog.
let pointerFocus = false
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', () => { pointerFocus = true }, true)
  window.addEventListener('keydown', event => {
    if (!event.metaKey && !event.altKey && !event.ctrlKey) pointerFocus = false
  }, true)
}

function viewportSize() {
  return {
    width: document.documentElement.clientWidth || window.innerWidth,
    height: document.documentElement.clientHeight || window.innerHeight,
  }
}

function tooltipPosition(anchor: DOMRect, tooltip: DOMRect, preferred: TooltipSide): Position {
  const { width, height } = viewportSize()
  const opposite: Record<TooltipSide, TooltipSide> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' }
  const room: Record<TooltipSide, number> = {
    top: anchor.top - ANCHOR_GAP - VIEWPORT_PADDING,
    right: width - anchor.right - ANCHOR_GAP - VIEWPORT_PADDING,
    bottom: height - anchor.bottom - ANCHOR_GAP - VIEWPORT_PADDING,
    left: anchor.left - ANCHOR_GAP - VIEWPORT_PADDING,
  }
  const required = preferred === 'top' || preferred === 'bottom' ? tooltip.height : tooltip.width
  const alternate = opposite[preferred]
  const side = room[preferred] >= required || room[preferred] >= room[alternate] ? preferred : alternate
  let left = anchor.left + (anchor.width - tooltip.width) / 2
  let top = anchor.top + (anchor.height - tooltip.height) / 2
  switch (side) {
    case 'right':
      left = anchor.right + ANCHOR_GAP
      break
    case 'bottom':
      top = anchor.bottom + ANCHOR_GAP
      break
    case 'left':
      left = anchor.left - tooltip.width - ANCHOR_GAP
      break
    default:
      top = anchor.top - tooltip.height - ANCHOR_GAP
  }
  return {
    left: Math.max(VIEWPORT_PADDING, Math.min(left, width - tooltip.width - VIEWPORT_PADDING)),
    top: Math.max(VIEWPORT_PADDING, Math.min(top, height - tooltip.height - VIEWPORT_PADDING)),
    side,
  }
}

/** Lightweight non-interactive tooltip for icon actions and short hints. */
export function Tooltip({
  content,
  children,
  side = 'top',
  delay = 350,
  disabled = false,
  className,
  getContainer,
  disabledTarget = false,
  targetLabel,
}: TooltipProps) {
  const id = useId()
  const [anchor, setAnchor] = useState<HTMLSpanElement | null>(null)
  const tooltipRef = useRef<HTMLSpanElement>(null)
  const timerRef = useRef<number | null>(null)
  const [requestedOpen, setIsOpen] = useState(false)
  const isOpen = requestedOpen && !disabled
  const [position, setPosition] = useState<Position | null>(null)
  const viewport = isOpen ? viewportSize() : undefined
  const modal = modalPopoverContainer(anchor)
  const requestedContainer = isOpen ? getContainer?.() : null
  const preferred = requestedContainer?.isConnected &&
    (!modal || modal.contains(requestedContainer)) &&
    !requestedContainer.matches('header, nav, main, aside, footer, [role="region"]')
    ? requestedContainer : modal
  const overlay = useOverlayLandmark(preferred ? null : anchor, isOpen)
  const container = isOpen && overlay.ready ? preferred ?? overlay.container : null

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }
  const close = () => {
    clearTimer()
    setIsOpen(false)
    setPosition(null)
  }
  const open = (wait: number) => {
    if (disabled) return
    clearTimer()
    const show = () => {
      timerRef.current = null
      setIsOpen(true)
    }
    if (wait === 0) show()
    else timerRef.current = window.setTimeout(show, wait)
  }

  useLayoutEffect(() => {
    if (!isOpen) return
    const tooltip = tooltipRef.current
    if (anchor === null || tooltip === null) return
    const measure = () => {
      const next = tooltipPosition(anchor.getBoundingClientRect(), tooltip.getBoundingClientRect(), side)
      setPosition(current => current?.left === next.left && current.top === next.top && current.side === next.side ? current : next)
    }
    measure()
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : undefined
    observer?.observe(tooltip)
    return () => observer?.disconnect()
  }, [isOpen, anchor, container, content, side])

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    const onViewportChange = () => close()
    window.addEventListener('pointerdown', close, true)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('scroll', onViewportChange, true)
    window.addEventListener('resize', onViewportChange)
    return () => {
      window.removeEventListener('pointerdown', close, true)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('scroll', onViewportChange, true)
      window.removeEventListener('resize', onViewportChange)
    }
  }, [isOpen])

  useEffect(() => {
    if (disabled) close()
  }, [disabled])

  useEffect(() => () => clearTimer(), [])

  return (
    <>
      <span
        ref={setAnchor}
        className="inline-flex"
        tabIndex={disabledTarget ? 0 : undefined}
        aria-label={targetLabel}
        aria-describedby={isOpen && typeof children !== 'function' ? id : undefined}
        onPointerEnter={() => open(delay)}
        onPointerLeave={close}
        onPointerDownCapture={close}
        onFocusCapture={event => {
          if (!pointerFocus && event.target.matches(':focus-visible')) open(0)
        }}
        onBlurCapture={close}
      >
        {typeof children === 'function' ? children({ 'aria-describedby': isOpen ? id : undefined }) : children}
      </span>
      {container &&
        createPortal(
          <span
            ref={tooltipRef}
            id={id}
            role="tooltip"
            data-side={position?.side}
            style={{
              left: position?.left ?? 0,
              top: position?.top ?? 0,
              visibility: position === null ? 'hidden' : 'visible',
              maxWidth: `min(16rem, ${Math.max(0, (viewport?.width ?? 0) - VIEWPORT_PADDING * 2)}px)`,
              maxHeight: Math.max(0, (viewport?.height ?? 0) - VIEWPORT_PADDING * 2),
              overflow: 'hidden',
              overflowWrap: 'anywhere',
              pointerEvents: 'none',
            }}
            className={cn(
              'ui-tooltip fixed z-[80] max-w-64 rounded-md border border-line bg-panel px-2 py-1 text-xs leading-4 text-text shadow-[var(--elevation-1)]',
              className,
            )}
          >
            {content}
          </span>,
          container,
        )}
    </>
  )
}
