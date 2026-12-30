import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'motion/react'
import { MOTION_VARIANTS } from './motion'
import { hasDisplacedToastFocus, takeToastOpener } from './modal-toast'
import { focusModalContent } from './modal-focus'

interface ExitFrame {
  document: Document
  rect: DOMRect
  panelOpacity: number
  overlayOpacity: number | undefined
  borderRadius: string
  boxShadow: string
  title: string
}

export function useModalLifecycle(open: boolean, reducedMotion: boolean) {
  const [session, setSession] = useState({ open, key: 0 })
  if (session.open !== open) {
    setSession({ open, key: session.key + (open ? 1 : 0) })
  }

  const contentRef = useRef<HTMLDivElement | null>(null)
  const overlayRef = useRef<HTMLDivElement | null>(null)
  const overlayOpacityRef = useRef<number | undefined>(undefined)
  const openerRef = useRef<{
    element: HTMLElement
    content: HTMLElement
    toast?: ReturnType<typeof takeToastOpener>
  } | null>(null)
  const frameRef = useRef<Omit<ExitFrame, 'overlayOpacity'> | null>(null)
  const [exitFrame, setExitFrame] = useState<ExitFrame | null>(null)

  const setOverlay = useCallback((node: HTMLDivElement | null) => {
    const overlay = overlayRef.current
    if (node) {
      overlayOpacityRef.current = undefined
    } else if (overlay && !reducedMotion) {
      const style = overlay.ownerDocument.defaultView?.getComputedStyle(overlay)
      overlayOpacityRef.current = style ? Number(style.opacity) : undefined
    }
    overlayRef.current = node
  }, [reducedMotion])

  const setContent = useCallback((node: HTMLDivElement | null) => {
    if (node) {
      frameRef.current = null
    } else if (!reducedMotion) {
      const panel = contentRef.current?.firstElementChild
      const style = panel?.ownerDocument.defaultView?.getComputedStyle(panel)
      if (panel && style) {
        frameRef.current = {
          document: panel.ownerDocument,
          rect: panel.getBoundingClientRect(),
          panelOpacity: Number(style.opacity),
          borderRadius: style.borderRadius,
          boxShadow: style.boxShadow,
          title: panel.querySelector('[data-slot="modal-title"]')?.textContent ?? '',
        }
      }
    }
    contentRef.current = node
  }, [reducedMotion])

  const rememberFocus = () => {
    const content = contentRef.current
    const toast = content && takeToastOpener(content)
    const active = toast?.element ?? content?.ownerDocument.activeElement
    openerRef.current = content && active instanceof HTMLElement
      ? { element: active, content, toast: toast ?? undefined }
      : null
  }
  const restoreFocus = useCallback((afterUnmount = false) => {
    const opener = openerRef.current
    if (!opener) return
    const { ownerDocument } = opener.element
    const active = ownerDocument.activeElement
    const fallback = !opener.element.isConnected || opener.element.closest('[inert]')

    // Radix resumes the parent focus trap as it finishes the closing autofocus event.
    if (fallback && !afterUnmount) return
    openerRef.current = null
    if (active !== ownerDocument.body && !hasDisplacedToastFocus(opener.content, active)) return
    if (fallback) {
      const parent = opener.toast?.parents.find(target =>
        target.isConnected && target.parentElement?.dataset.state === 'open' &&
        target.querySelector('[data-slot="toast-viewport"]'),
      )?.parentElement
      if (parent) focusModalContent(parent)
      return
    }
    if (opener.toast && opener.element.closest('[aria-modal="true"]') !== opener.toast.scope) return
    opener.element.focus({ preventScroll: true })
  }, [])

  useLayoutEffect(() => {
    const frame = frameRef.current
    setExitFrame(!open && !reducedMotion && frame ? { ...frame, overlayOpacity: overlayOpacityRef.current } : null)
    if (!open) {
      frameRef.current = null
      overlayOpacityRef.current = undefined
    }
  }, [open, reducedMotion])

  useEffect(() => {
    // Radix has removed the trap and aria-hidden by the time passive effects run.
    if (!open) restoreFocus()
  }, [open, restoreFocus])

  function onCloseAutoFocus(event: Event) {
    event.preventDefault()
    // Also cover consumers that unmount the entire component on close.
    if (!contentRef.current) restoreFocus(true)
  }

  return {
    key: session.key, contentRef, setContent, setOverlay, rememberFocus, onCloseAutoFocus,
    exitFrame: open || reducedMotion ? null : exitFrame,
    clearExit: () => setExitFrame(null),
  }
}

export function ModalExit({ frame, kind, overlayClassName = 'bg-black/50 backdrop-blur-[2px]', onComplete }: {
  frame: ExitFrame | null
  kind: 'dialog' | 'drawer' | 'drawerLeft'
  overlayClassName?: string
  onComplete: () => void
}) {
  if (!frame) return null
  const { document, rect, panelOpacity, overlayOpacity, borderRadius, boxShadow, title } = frame
  return createPortal(
    <div ref={node => node?.setAttribute('inert', '')} aria-hidden="true"
      data-slot={kind === 'dialog' ? 'dialog-exit' : 'drawer-exit'}
      className="fixed inset-0 z-(--ui-z-modal) pointer-events-none!">
      {overlayOpacity !== undefined && (
        <motion.div
          className={`absolute inset-0 ${overlayClassName}`}
          initial={{ opacity: overlayOpacity }}
          animate={MOTION_VARIANTS.overlay.exit}
        />
      )}
      <motion.div
        className="absolute overflow-hidden bg-panel"
        style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height, borderRadius, boxShadow }}
        initial={{ opacity: panelOpacity }}
        animate={MOTION_VARIANTS[kind].exit}
        onAnimationComplete={onComplete}
      >
        <div className="flex min-h-12 items-center border-b border-line px-4 text-sm font-semibold text-text">
          {title}
        </div>
      </motion.div>
    </div>,
    document.body,
  )
}
