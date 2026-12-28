import { useCallback, useLayoutEffect, useState } from 'react'

export function hasOpenModalPopover(content: HTMLElement | null): boolean {
  return content !== null && content.querySelector('[data-modal-popover][data-state="open"]') !== null
}

export function useModalPopoverPortal<T extends HTMLElement = HTMLButtonElement>() {
  const [trigger, triggerRef] = useState<T | null>(null)
  // Dialog scroll lock allows wheel and touch events inside its content.
  const container = trigger?.closest<HTMLElement>('[data-slot="dialog-content"], [data-slot="drawer-content"]')
  return { trigger, triggerRef, container }
}

function findOverlayLandmark(element: HTMLElement | null | undefined) {
  return element?.closest<HTMLElement>(
    'main, header, nav, aside, footer, [role="main"], [role="navigation"], [role="banner"], [role="contentinfo"], [role="complementary"], [role="region"], [role="dialog"], [role="alertdialog"], dialog',
  )
}

function needsTopLayer(landmark: HTMLElement) {
  for (let element: HTMLElement | null = landmark; element; element = element.parentElement) {
    const css = getComputedStyle(element)
    if ([css.transform, css.perspective, css.filter, css.backdropFilter, css.translate, css.rotate, css.scale, css.clipPath]
      .some(value => value && value !== 'none') ||
      /layout|paint|strict|content/.test(css.contain) ||
      /transform|translate|rotate|scale|perspective|filter|contain/.test(css.willChange) ||
      css.contentVisibility === 'auto' || (css.containerType && css.containerType !== 'normal')) return true
  }
  return false
}

interface OverlayPlacement {
  landmark: HTMLElement
  container: HTMLElement
  host?: HTMLElement
  ready: boolean
}

export function useOverlayLandmark(anchor: HTMLElement | null, open: boolean) {
  const landmark = findOverlayLandmark(anchor)
  const [placement, setPlacement] = useState<OverlayPlacement>()
  const current = placement?.landmark === landmark ? placement : undefined
  const host = current?.host

  useLayoutEffect(() => {
    if (!open) {
      // Keep the previous container until Radix finishes its exit animation.
      setPlacement(previous => previous?.ready ? { ...previous, ready: false } : previous)
      return
    }
    if (!landmark) return
    if (!needsTopLayer(landmark)) {
      setPlacement({ landmark, container: landmark, ready: true })
      return
    }
    const host = landmark.ownerDocument.createElement('div')
    // Keep the popup inside its semantic container while painting it above clipping ancestors.
    if (typeof host.showPopover !== 'function') {
      setPlacement({ landmark, container: landmark.ownerDocument.body, ready: true })
      return
    }
    host.className = 'ui-overlay-portal'
    host.setAttribute('popover', 'manual')
    landmark.append(host)
    setPlacement({ landmark, container: host, host, ready: true })
  }, [landmark, open])

  useLayoutEffect(() => () => host?.remove(), [host])

  const showSurface = useCallback((surface: HTMLElement | null) => {
    if (!host?.isConnected) return
    const visible = host.matches(':popover-open')
    if (surface && host.contains(surface) && !visible) host.showPopover()
    if (!surface && visible) host.hidePopover()
  }, [host])

  return { container: current?.container ?? landmark, ready: !landmark || current?.ready, showSurface }
}
