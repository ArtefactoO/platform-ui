import { useCallback, useRef, useState, type RefObject } from 'react'
import { focusModalContent, focusReopenedPopover } from './modal-focus'

export const BEFORE_REPLAYED_SELECT_PRESS = 'ui-before-replayed-select-press'

function focusReopenedSurface(surface: HTMLElement) {
  // Repeat the Radix autofocus event when Presence reuses the mounted surface.
  let target: HTMLElement | null
  if (surface.hasAttribute('data-radix-menu-content')) {
    if (!surface.dispatchEvent(new CustomEvent('rovingFocusGroup.onEntryFocus', { cancelable: true }))) return
    target = surface.querySelector('[role^="menuitem"]:not([data-disabled])')
  } else if (surface.getAttribute('role') === 'listbox') {
    target = surface.querySelector('[role="option"][data-state="checked"]:not([data-disabled])')
      ?? surface.querySelector('[role="option"]:not([data-disabled])')
  } else {
    if (!surface.dispatchEvent(new CustomEvent('focusScope.autoFocusOnMount', { cancelable: true }))) return
    target = surface.querySelector('input[cmdk-input]:not(:disabled)')
    if (!target) {
      focusReopenedPopover(surface)
      return
    }
  }
  focusModalContent(surface, { current: target })
}

export function usePopoverSurfaceExit(
  trigger: HTMLElement | null, restoreFocus = true, openRef?: RefObject<boolean>,
) {
  const cleanupRef = useRef<(() => void) | null>(null)

  const ref = useCallback((surface: HTMLElement | null) => {
    cleanupRef.current?.()
    cleanupRef.current = null
    if (!surface) return

    const doc = surface.ownerDocument
    const view = doc.defaultView
    let focusTimer: number | undefined
    const sync = () => {
      const closed = surface.dataset.state === 'closed'
      if (closed === surface.hasAttribute('inert')) return
      const active = doc.activeElement
      view?.clearTimeout(focusTimer)
      surface.toggleAttribute('inert', closed)
      if (closed && active instanceof HTMLElement && surface.contains(active)) {
        active.blur()
        if (restoreFocus) {
          // Let the keystroke that closed the surface finish its native action.
          focusTimer = view?.setTimeout(() => {
            if (!openRef?.current && doc.activeElement === doc.body && surface.dataset.state === 'closed') {
              trigger?.focus({ preventScroll: true })
            }
          }, 0)
        }
      } else if (!closed && (active === trigger || active === doc.body)) {
        focusReopenedSurface(surface)
      }
    }

    // Radix retains the surface until animationend, including for uncontrolled roots.
    const observer = new MutationObserver(sync)
    observer.observe(surface, { attributes: true, attributeFilter: ['data-state'] })
    cleanupRef.current = () => {
      observer.disconnect()
      view?.clearTimeout(focusTimer)
    }
    sync()
  }, [restoreFocus, trigger, openRef])

  function onCloseAutoFocus(event: Event) {
    const surface = event.target
    if (surface instanceof HTMLElement && surface.hasAttribute('inert')) {
      const { activeElement, body } = surface.ownerDocument
      if (activeElement !== body) event.preventDefault()
    }
  }

  return { ref, onCloseAutoFocus }
}

/**
 * Radix data-state drives a short opacity change on open/close. The stable
 * class cannot replay the reveal when focus moves between list options.
 */
export function usePopoverSurfaceMotion() {
  const [open, setOpen] = useState(false)

  return {
    open,
    setOpen,
    surfaceClassName: 'ui-popover-surface',
  }
}
