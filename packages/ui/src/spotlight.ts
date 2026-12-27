import type { PointerEvent } from 'react'

export function moveSpotlight(event: PointerEvent<HTMLElement>) {
  if (event.pointerType === 'touch' || window.matchMedia?.('(pointer: coarse), (prefers-reduced-motion: reduce)').matches) return
  const { currentTarget, clientX, clientY } = event
  const { left, top } = currentTarget.getBoundingClientRect()
  currentTarget.style.setProperty('--ui-spot-x', (clientX - left) + 'px')
  currentTarget.style.setProperty('--ui-spot-y', (clientY - top) + 'px')
}
