import { flushSync } from 'react-dom'
import {
  palettes, themeTokens,
  type PaletteId,
} from '@sintezza/platform-ui-core'

import { isReducedMotion, subscribeMotionPreference } from './motion-preference'
import { BEFORE_REPLAYED_SELECT_PRESS } from './popover-motion'
import { createThemeCreep } from './theme-creep'

export { DEFAULT_CONTRAST, DEFAULT_PALETTE, themeContrasts } from '@sintezza/platform-ui-core'
export type { MotionPreference, ThemeContrast, ThemeMode, ThemePreference } from '@sintezza/platform-ui-core'

export interface Palette {
  id: PaletteId
  swatch: string
}

export const PALETTES: readonly Palette[] = palettes.map(({ id }) => ({
  id,
  swatch: themeTokens[id].dark.accent,
}))

export {
  createThemeController, currentPalette, currentTheme, initTheme, systemTheme,
  type ThemeControllerOptions, type CustomPalette, type ThemePaletteId, type ThemePaletteMatrix,
} from '@sintezza/platform-ui-core'

export { syncThemedFavicon, useThemedFavicon, useTabBadge, type FaviconBadge, type UseThemedFaviconOptions, type UseTabBadgeOptions } from './themed-favicon'
export type { BrandGlowConfig } from './themed-brand-renderer'

type ThemeTransitionOrigin = { x: number; y: number } | MouseEvent | HTMLElement | null

const CREEP_DURATION = 2800
const CREEP_FRAME_COUNT = Math.ceil(CREEP_DURATION * 60 / 1000)
const TRANSITION_TEARDOWN_TIMEOUT = 50
const STOLEN_CLICK_TTL = 1500
const themeControls = '[data-slot="account-menu-content"], [data-slot="custom-theme-editor"], [data-slot="account-trigger"], [data-slot="setup-preferences"]'
let finishActiveTransition: (() => void) | undefined
let teardown: Promise<void> | undefined
let pendingStart: (() => void) | undefined

function isPageTarget(target: EventTarget | null): boolean {
  return target === document.documentElement || target === document.body
}

const widgetRoles = [
  'button', 'checkbox', 'combobox', 'grid', 'gridcell', 'link', 'listbox', 'menu', 'menubar', 'menuitem',
  'menuitemcheckbox', 'menuitemradio', 'option', 'progressbar', 'radio', 'radiogroup', 'scrollbar',
  'searchbox', 'slider', 'spinbutton', 'switch', 'tab', 'tablist', 'tabpanel', 'textbox', 'tree', 'treegrid', 'treeitem',
]
const interactiveControl = [
  'button', 'a[href]', 'input', 'select', 'textarea', 'summary', 'label',
  ...widgetRoles.map(role => `[role~="${role}"]`),
  '[role~="separator"][tabindex]', '[tabindex]:not([tabindex="-1"])',
  '[contenteditable]:not([contenteditable="false"])',
].join(', ')

function mouseEventOptions(event: MouseEvent): MouseEventInit {
  return {
    bubbles: true, cancelable: true, composed: true, view: event.view, detail: 1,
    clientX: event.clientX, clientY: event.clientY, screenX: event.screenX, screenY: event.screenY,
    movementX: event.movementX, movementY: event.movementY, relatedTarget: event.relatedTarget,
    altKey: event.altKey, ctrlKey: event.ctrlKey, metaKey: event.metaKey, shiftKey: event.shiftKey,
    button: event.button, buttons: event.buttons,
  }
}

function isAvailable(target: Element): boolean {
  return target.isConnected && !target.closest(':disabled, [aria-disabled="true"], [inert]')
}

function livePointerTarget(event: PointerEvent): Element | null | undefined {
  return event.target instanceof Element && event.target.isConnected && !isPageTarget(event.target)
    ? event.target
    : document.elementFromPoint?.(event.clientX, event.clientY)
}

function forwardMouseGesture(down: PointerEvent, downTarget: Element): void {
  const listeners = new AbortController()
  const capture = { capture: true, signal: listeners.signal }
  const fallbackTarget = () => downTarget.isConnected ? downTarget : document
  let last = down
  const finish = (event: PointerEvent, target: EventTarget) => {
    listeners.abort()
    target.dispatchEvent(new MouseEvent('mouseup', { ...mouseEventOptions(event), button: 0, buttons: 0 }))
  }
  const cancel = () => finish(last, fallbackTarget())

  // A replayed mousedown needs a matching mouseup even if click recovery expires or detects a drag.
  window.addEventListener('pointermove', event => {
    if (event.pointerId !== down.pointerId) return
    const target = livePointerTarget(event) ?? fallbackTarget()
    if ((event.buttons & 1) === 0) {
      finish(event, target)
      return
    }
    last = event
    target.dispatchEvent(new MouseEvent('mousemove', mouseEventOptions(event)))
  }, capture)
  window.addEventListener('pointerup', event => {
    if (event.pointerId === down.pointerId) finish(event, livePointerTarget(event) ?? fallbackTarget())
  }, capture)
  window.addEventListener('pointercancel', event => {
    if (event.pointerId === down.pointerId) cancel()
  }, capture)
  window.addEventListener('pointerdown', cancel, capture)
  window.addEventListener('blur', cancel, { signal: listeners.signal })
}

function recoverStolenClick(
  down: PointerEvent, downTarget: Element, downControl: Element | null, preventFocus: boolean,
): void {
  const started = Date.now()
  const expanded = downControl?.getAttribute('aria-expanded')
  const movedTooFar = (event: PointerEvent) =>
    Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) > 16
  const getClickTarget = (target: Element) => {
    if (!isAvailable(downTarget) || !isAvailable(target) || downControl !== target.closest(interactiveControl)) return null
    let commonAncestor: Element | null = downTarget
    while (commonAncestor && !commonAncestor.contains(target)) commonAncestor = commonAncestor.parentElement
    return commonAncestor && !isPageTarget(commonAncestor) ? commonAncestor : null
  }
  const listeners = new AbortController()
  const clear = () => {
    listeners.abort()
    window.clearTimeout(timeout)
  }
  const timeout = window.setTimeout(clear, STOLEN_CLICK_TTL)
  const capture = { capture: true, signal: listeners.signal }
  const once = { ...capture, once: true }
  let upTarget: Element | null = null

  window.addEventListener('pointerdown', clear, once)
  window.addEventListener('pointercancel', clear, once)
  window.addEventListener('blur', clear, { signal: listeners.signal, once: true })
  window.addEventListener('scroll', clear, once)
  window.addEventListener('pointermove', event => {
    if (event.pointerId === down.pointerId &&
      (movedTooFar(event) || event.getCoalescedEvents?.().some(movedTooFar))
    ) clear()
  }, capture)
  window.addEventListener('pointerup', event => {
    if (event.pointerId !== down.pointerId || movedTooFar(event)) {
      clear()
      return
    }
    const target = livePointerTarget(event)
    if (target && !isPageTarget(target) && getClickTarget(target)) upTarget = target
    else clear()
  }, once)
  window.addEventListener('click', event => {
    clear()
    if (
      event.defaultPrevented || event.detail === 0 || event.button !== 0 ||
      ('pointerId' in event && event.pointerId !== down.pointerId) ||
      Date.now() - started >= STOLEN_CLICK_TTL || downControl?.getAttribute('aria-expanded') !== expanded ||
      !upTarget
    ) return
    const clickTarget = getClickTarget(upTarget)
    if (!clickTarget) return

    const orphanedClick = isPageTarget(event.target)
    const needsTouchMousePair = down.pointerType === 'touch' && !preventFocus
    if (!orphanedClick && !(needsTouchMousePair && event.target === clickTarget)) return
    if (orphanedClick) {
      event.stopImmediatePropagation()
      event.preventDefault()
    }

    // Chromium can deliver the native tap click to the live target without its compatibility pair.
    let mouseDownPrevented = false
    if (needsTouchMousePair) {
      const mouse = mouseEventOptions(event)
      mouseDownPrevented = !clickTarget.dispatchEvent(new MouseEvent('mousedown', { ...mouse, buttons: 1 }))
      const releaseTarget = upTarget.isConnected ? upTarget : clickTarget.isConnected ? clickTarget : document
      releaseTarget.dispatchEvent(new MouseEvent('mouseup', { ...mouse, buttons: 0 }))
    }
    if (!preventFocus && !mouseDownPrevented && downControl instanceof HTMLElement && !downControl.contains(document.activeElement)) {
      downControl.focus({ preventScroll: true })
    }
    if (orphanedClick && getClickTarget(upTarget) === clickTarget) {
      clickTarget.dispatchEvent(new MouseEvent('click', mouseEventOptions(event)))
    }
  }, once)
}

function forwardStolenPointerDown(event: PointerEvent, downTarget: Element | null | undefined): void {
  if (!downTarget || isPageTarget(downTarget) || !isAvailable(downTarget)) return

  event.stopPropagation()
  event.preventDefault()
  const downControl = downTarget.closest(interactiveControl)
  if (downControl?.matches('button[role~="combobox"][aria-autocomplete="none"]')) {
    // Let an outside AccountMenu dismiss before Select mounts its modal layer.
    flushSync(() => {
      downControl.dispatchEvent(new Event(BEFORE_REPLAYED_SELECT_PRESS, { bubbles: true, composed: true }))
    })
    if (!isAvailable(downTarget)) return
  }
  const expanded = downControl?.getAttribute('aria-expanded')
  const mouse = mouseEventOptions(event)
  const replayedDown = new PointerEvent('pointerdown', {
    ...mouse, detail: event.detail,
    pointerId: event.pointerId, pointerType: event.pointerType, isPrimary: event.isPrimary,
    width: event.width, height: event.height, pressure: event.pressure, tangentialPressure: event.tangentialPressure,
    tiltX: event.tiltX, tiltY: event.tiltY, twist: event.twist,
    altitudeAngle: event.altitudeAngle, azimuthAngle: event.azimuthAngle,
  })
  downTarget.dispatchEvent(replayedDown)
  let preventFocus = replayedDown.defaultPrevented
  if (!preventFocus && isAvailable(downTarget) && event.pointerType !== 'touch') {
    preventFocus = !downTarget.dispatchEvent(new MouseEvent('mousedown', mouse))
    forwardMouseGesture(event, downTarget)
  }
  // An opened menu owns focus. Other controls can cancel focusing and still handle click.
  if (downControl?.getAttribute('aria-expanded') === expanded) {
    recoverStolenClick(event, downTarget, downControl, preventFocus)
  }
}

export function runThemeTransition(apply: () => void, origin?: ThemeTransitionOrigin): void {
  pendingStart = undefined
  finishActiveTransition?.()
  if (typeof document === 'undefined' || typeof document.startViewTransition !== 'function') {
    apply()
    return
  }

  const root = document.documentElement
  const { innerWidth: width, innerHeight: height } = window
  const anchor = origin instanceof HTMLElement
    ? origin
    : origin instanceof MouseEvent && origin.detail === 0 && origin.currentTarget instanceof HTMLElement
      ? origin.currentTarget
      : null
  const bounds = anchor?.getBoundingClientRect()
  const originX = bounds ? bounds.left + bounds.width / 2 : origin && 'x' in origin ? origin.x : width / 2
  const originY = bounds ? bounds.top + bounds.height / 2 : origin && 'y' in origin ? origin.y : height / 2
  const x = Number.isFinite(originX) ? Math.min(width, Math.max(0, originX)) : width / 2
  const y = Number.isFinite(originY) ? Math.min(height, Math.max(0, originY)) : height / 2

  const start = () => {
    pendingStart = undefined
    if (document.hidden || isReducedMotion() || !root.animate || !(width > 0 && height > 0)) {
      apply()
      return
    }
    startThemeCreep(apply, width, height, x, y)
  }

  if (teardown && !document.hidden && !isReducedMotion()) {
    pendingStart = start
    void teardown.then(() => {
      if (pendingStart === start) start()
    })
  } else start()
}

function startThemeCreep(apply: () => void, width: number, height: number, x: number, y: number) {
  const root = document.documentElement
  const paint = createThemeCreep(width, height, x, y)
  const canvas = document.createElement('canvas')
  canvas.className = 'ui-theme-creep-canvas'
  canvas.setAttribute('aria-hidden', 'true')
  canvas.width = width
  canvas.height = height
  const context = typeof Path2D === 'function' ? canvas.getContext('2d') : null
  if (context) {
    context.lineCap = 'round'
    context.lineJoin = 'round'
    document.body.append(canvas)
  }

  const listeners = new AbortController()
  let transition: ViewTransition | undefined
  let animation: Animation | undefined
  let frame: number | undefined
  let applied = false

  const update = () => {
    if (applied) return
    applied = true
    flushSync(apply)
  }
  const clear = () => {
    if (finishActiveTransition !== finishNow) return
    finishActiveTransition = undefined
    listeners.abort()
    if (frame !== undefined) window.cancelAnimationFrame(frame)
    animation?.cancel()
    canvas.remove()
    delete root.dataset.uiThemeTransition
  }
  const finishNow = () => {
    clear()
    if (transition) {
      // The next capture must wait until the skipped snapshots are torn down.
      const finished = transition.finished
      const wait = new Promise<void>(resolve => {
        const timeout = window.setTimeout(resolve, TRANSITION_TEARDOWN_TIMEOUT)
        const settle = () => {
          window.clearTimeout(timeout)
          resolve()
        }
        void finished.then(settle, settle)
      })
      teardown = wait
      void wait.then(() => { if (teardown === wait) teardown = undefined })
      transition.skipTransition()
    }
    // A skipped native transition can still have its update callback queued.
    update()
  }

  finishActiveTransition = finishNow
  root.dataset.uiThemeTransition = ''
  const options = { capture: true, signal: listeners.signal }
  const unsubscribeMotion = subscribeMotionPreference(() => { if (isReducedMotion()) finishNow() })
  listeners.signal.addEventListener('abort', unsubscribeMotion, { once: true })
  document.addEventListener('visibilitychange', () => { if (document.hidden) finishNow() }, options)
  document.addEventListener('keydown', finishNow, options)
  document.addEventListener('pointerdown', event => {
    const hit = document.elementFromPoint?.(event.clientX, event.clientY)
    const pageTarget = isPageTarget(event.target)
    const insideControls = (hit && !isPageTarget(hit) ? hit : event.target instanceof Element ? event.target : null)
      ?.closest(themeControls)
    if (!insideControls) finishNow()

    if (pageTarget && event.isPrimary && event.button === 0) {
      forwardStolenPointerDown(event, insideControls ? hit : document.elementFromPoint?.(event.clientX, event.clientY))
    }
  }, options)
  window.addEventListener('resize', finishNow, options)

  try {
    transition = document.startViewTransition(update)
  } catch {
    finishNow()
    return
  }

  void transition.finished.then(clear, clear)
  void transition.ready.then(() => {
    if (finishActiveTransition !== finishNow) return
    const frames = Array.from({ length: CREEP_FRAME_COUNT + 1 }, (_, index) =>
      paint(index / CREEP_FRAME_COUNT, context !== null),
    )
    animation = root.animate(frames.map(({ path }) => ({
      clipPath: `path("${path}")`,
      // Marching squares can split or merge contours between samples.
      easing: 'steps(1, jump-end)',
    })), {
      duration: CREEP_DURATION,
      easing: 'linear',
      fill: 'forwards',
      pseudoElement: '::view-transition-new(root)',
    })

    if (context) {
      const style = getComputedStyle(root)
      const accent = style.getPropertyValue('--ui-accent').trim() || style.getPropertyValue('--accent').trim()
      const effect = animation.effect
      const tick = () => {
        const progress = effect?.getComputedTiming().progress ?? 0
        frames[Math.floor(progress * CREEP_FRAME_COUNT)].draw(context, accent)
        if (progress < 1) frame = window.requestAnimationFrame(tick)
      }
      tick()
    }
  }).catch(() => {
    if (finishActiveTransition === finishNow) finishNow()
  })
}
