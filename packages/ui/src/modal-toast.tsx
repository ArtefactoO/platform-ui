import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState } from 'react'

type RegisterToastTarget = (node: HTMLDivElement, mounted: boolean) => void
export const ToastTargetContext = createContext<RegisterToastTarget | null>(null)
const toastOpeners = new WeakMap<HTMLElement, {
  element: HTMLElement
  scope: Element | null
  parents: readonly HTMLDivElement[]
}>()
const displacedToastFocus = new WeakMap<HTMLElement, HTMLElement>()

export function takeToastOpener(content: HTMLElement) {
  const opener = toastOpeners.get(content)
  toastOpeners.delete(content)
  return opener
}

export function hasDisplacedToastFocus(content: HTMLElement, active: Element | null) {
  return active != null && displacedToastFocus.get(content) === active
}

export function ModalToastTarget() {
  const register = useContext(ToastTargetContext)
  const target = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const node = target.current
    if (!node || !register) return
    register(node, true)
    return () => register(node, false)
  }, [register])
  return register && <div ref={target} className="contents" />
}

export function useToastPortal() {
  const [host, setHost] = useState<HTMLDivElement | null>(null)
  const home = useRef<HTMLDivElement>(null)
  const targets = useRef<HTMLDivElement[]>([])
  const portal = useRef<HTMLDivElement | null>(null)

  useLayoutEffect(() => {
    if (!home.current) return
    const node = home.current.ownerDocument.createElement('div')
    node.className = 'ui-toast-host'
    portal.current = node
    moveHost(node, home.current, targets.current.at(-1))
    setHost(node)
    return () => {
      portal.current = null
      node.remove()
    }
  }, [])

  const registerTarget = useCallback<RegisterToastTarget>((target, mounted) => {
    const content = target.parentElement
    const active = target.ownerDocument.activeElement
    const focusedToast = active instanceof HTMLElement && portal.current?.contains(active) ? active : null
    if (mounted) {
      targets.current.push(target)
      if (content) {
        displacedToastFocus.delete(content)
        // Moving the viewport clears focus before Radix runs onOpenAutoFocus.
        if (focusedToast) {
          toastOpeners.set(content, {
            element: focusedToast,
            scope: focusedToast.closest('[aria-modal="true"]'),
            parents: targets.current.slice(0, -1).reverse(),
          })
        }
      }
    } else {
      if (content && focusedToast && targets.current.at(-1) === target) {
        displacedToastFocus.set(content, focusedToast)
      }
      targets.current = targets.current.filter(node => node !== target)
    }

    // Keep the portal mounted while moving it into the active Radix focus scope.
    if (portal.current && home.current) moveHost(portal.current, home.current, targets.current.at(-1))
    if (mounted && focusedToast && target.ownerDocument.activeElement === focusedToast) focusedToast.blur()
  }, [])

  return { host, home, registerTarget }
}

function moveHost(node: HTMLDivElement, home: HTMLDivElement, target: HTMLDivElement | undefined) {
  const parent = target ?? home
  if (node.parentElement === parent) return
  const topLayer = typeof node.showPopover === 'function'
  parent.append(node)
  node.toggleAttribute('data-modal-toast', target !== undefined)
  if (topLayer && target) node.setAttribute('popover', 'manual')
  else node.removeAttribute('popover')
  if (topLayer && target && node.isConnected) node.showPopover()
}

export function isToastTarget(event: Event) {
  return event.target instanceof Element && event.target.closest('[data-slot="toast-viewport"]') !== null
}

export function preventToastDismissal(event: Event) {
  if (isToastTarget(event)) event.preventDefault()
}
