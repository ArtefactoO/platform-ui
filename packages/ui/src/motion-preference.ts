import { useSyncExternalStore } from 'react'

const reducedMotionQuery = '(prefers-reduced-motion: reduce)'
const listeners = new Set<() => void>()
let stopListening: (() => void) | undefined

export function motionOverride() {
  const value = typeof document === 'undefined' ? undefined : document.documentElement.dataset.motion
  return value === 'full' || value === 'reduced' ? value : null
}

export function isReducedMotion(): boolean {
  const override = motionOverride()
  return override ? override === 'reduced'
    : typeof window !== 'undefined' && Boolean(window.matchMedia?.(reducedMotionQuery).matches)
}

export function subscribeMotionPreference(listener: () => void) {
  listeners.add(listener)
  if (listeners.size === 1) {
    const notify = () => listeners.forEach(callback => callback())
    const observer = new MutationObserver(notify)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] })
    const media = window.matchMedia?.(reducedMotionQuery)
    media?.addEventListener?.('change', notify)
    stopListening = () => {
      observer.disconnect()
      media?.removeEventListener?.('change', notify)
    }
  }
  return () => {
    listeners.delete(listener)
    if (!listeners.size) {
      stopListening?.()
      stopListening = undefined
    }
  }
}

const serverMotion = () => null

export function useReducedMotion(): boolean | null {
  return useSyncExternalStore(subscribeMotionPreference, isReducedMotion, serverMotion)
}

export function useMotionOverride() {
  return useSyncExternalStore(subscribeMotionPreference, motionOverride, serverMotion)
}
