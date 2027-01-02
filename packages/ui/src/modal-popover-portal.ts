import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react'

export function hasOpenModalPopover(content: HTMLElement | null): boolean {
  return content !== null && content.querySelector('[data-modal-popover][data-state="open"]') !== null
}

export function useModalPopoverDismissal(contentRef: RefObject<HTMLElement | null>) {
  const popoverPointers = useRef(new WeakSet<PointerEvent>())
  return {
    onOverlayPointerDown(event: ReactPointerEvent) {
      // A child layer can close on pointerdown before Radix asks the modal to dismiss on click.
      if (hasOpenModalPopover(contentRef.current)) popoverPointers.current.add(event.nativeEvent)
    },
    isDismissingPopover(event?: PointerEvent) {
      return (event !== undefined && popoverPointers.current.has(event)) || hasOpenModalPopover(contentRef.current)
    },
  }
}

export function modalPopoverContainer(anchor: HTMLElement | null | undefined) {
  return anchor?.closest<HTMLElement>('[data-slot="dialog-content"], [data-slot="drawer-content"], [data-slot="modal-dialog"], [data-slot="drawer-dialog"], dialog')
}

export function useModalPopoverPortal<T extends HTMLElement = HTMLButtonElement>() {
  const [trigger, triggerRef] = useState<T | null>(null)
  // Modal scroll locks and the native top layer rely on the content staying inside.
  return { trigger, triggerRef, container: modalPopoverContainer(trigger) }
}

interface OverlayLandmark {
  element: HTMLDivElement
  users: number
  checkEmpty: () => void
}

const landmarks = new WeakMap<Document, OverlayLandmark>()

function acquireLandmark(doc: Document, label: string) {
  const existing = landmarks.get(doc)
  if (existing) {
    existing.users++
    existing.element.setAttribute('aria-label', label)
    return existing
  }

  const element = doc.createElement('div')
  element.dataset.slot = 'ui-overlay-landmark'
  element.className = 'ui-overlay-landmark'
  element.setAttribute('role', 'region')
  element.setAttribute('aria-label', label)
  const landmark: OverlayLandmark = { element, users: 1, checkEmpty }
  const observer = new MutationObserver(checkEmpty)

  function checkEmpty() {
    // Radix retains the mounted surface during its exit animation.
    if (landmark.users || element.childElementCount) return
    observer.disconnect()
    element.remove()
    landmarks.delete(doc)
  }

  observer.observe(element, { childList: true })
  landmarks.set(doc, landmark)
  const topLayer = typeof element.showPopover === 'function'
  if (topLayer) element.setAttribute('popover', 'manual')
  doc.body.append(element)
  if (topLayer) element.showPopover()
  return landmark
}

export function useOverlayLandmark(anchor: HTMLElement | null, open: boolean) {
  const { t } = useUIStrings()
  const label = t('overlayLandmark')
  const doc = anchor?.ownerDocument
  const [element, setElement] = useState<HTMLDivElement>()

  useLayoutEffect(() => {
    if (!doc || !open) return
    const landmark = acquireLandmark(doc, label)
    setElement(landmark.element)
    return () => {
      landmark.users--
      landmark.checkEmpty()
    }
  }, [doc, label, open])

  const container = element?.isConnected && element.ownerDocument === doc ? element : undefined
  return { container, ready: !doc || container !== undefined }
}
