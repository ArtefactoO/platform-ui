import type { PointerEvent } from 'react'
import { isReducedMotion } from './motion-preference'

export function moveSpotlight(event: PointerEvent<HTMLElement>) {
  if (event.pointerType === 'touch' || isReducedMotion()) {
    clearSpotlight(event)
    return
  }
  if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return
  const { currentTarget, clientX, clientY } = event
  const { left, top } = currentTarget.getBoundingClientRect()
  currentTarget.style.setProperty('--ui-spot-x', (clientX - left) + 'px')
  currentTarget.style.setProperty('--ui-spot-y', (clientY - top) + 'px')
  if (currentTarget.dataset.spotlight !== 'active') currentTarget.dataset.spotlight = 'active'
}

export function clearSpotlight(event: PointerEvent<HTMLElement>) {
  delete event.currentTarget.dataset.spotlight
}

export const spotlightHandlers = {
  onPointerMove: moveSpotlight,
  onPointerLeave: clearSpotlight,
  onPointerDown(event: PointerEvent<HTMLElement>) {
    if (event.pointerType === 'touch') clearSpotlight(event)
  },
}
