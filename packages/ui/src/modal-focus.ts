import type { RefObject } from 'react'

function isVisible(target: HTMLElement) {
  const view = target.ownerDocument.defaultView
  if (!view || target.closest('[hidden], [inert]')) return false
  if (['hidden', 'collapse'].includes(view.getComputedStyle(target).visibility)) return false
  for (let element: HTMLElement | null = target; element; element = element.parentElement) {
    if (view.getComputedStyle(element).display === 'none') return false
  }
  return true
}

function focusFirst(content: HTMLElement, popover: boolean) {
  for (const candidate of content.querySelectorAll<HTMLElement>('*')) {
    if (typeof candidate.focus !== 'function' ||
      candidate.matches(':disabled, input[type="hidden"], [data-modal-close], [data-slot="copy-button"]')) continue
    // Radix excludes links from automatic Popover focus, while keeping them tabbable.
    if (popover && candidate.tagName === 'A') continue
    if (!(candidate.tabIndex >= 0 || (!popover && candidate.hasAttribute('data-autofocus')))) continue
    if (candidate.closest('[data-slot="toast-viewport"]') || candidate.querySelector('[data-slot="copy-button"]') || !isVisible(candidate)) continue
    candidate.focus({ preventScroll: true })
    if (content.ownerDocument.activeElement === candidate) {
      if (popover && candidate.tagName === 'INPUT') (candidate as HTMLInputElement).select()
      return
    }
  }
  content.focus({ preventScroll: true })
}

export function focusReopenedPopover(content: HTMLElement) {
  focusFirst(content, true)
}

/** Implicit autofocus skips close and copy actions, which stay tabbable. */
export function focusModalContent(
  content: HTMLElement | null,
  initialFocusRef?: RefObject<HTMLElement | null>,
): void {
  const explicit = initialFocusRef?.current
  if (explicit && isVisible(explicit)) {
    explicit.focus({ preventScroll: true })
    if (explicit.ownerDocument.activeElement === explicit) return
  }
  if (content) focusFirst(content, false)
}
