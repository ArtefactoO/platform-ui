import { afterEach, expect, it, vi } from 'vitest'
import { runThemeTransition } from './theme'

afterEach(() => vi.unstubAllGlobals())

it('applies synchronously without View Transitions', () => {
  const apply = vi.fn()
  runThemeTransition(apply)
  expect(apply).toHaveBeenCalledOnce()
})

it('skips the animation for reduced motion even when the API is present', () => {
  const apply = vi.fn()
  const start = vi.fn()
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })))
  Object.defineProperty(document, 'startViewTransition', { value: start, configurable: true })
  try {
    runThemeTransition(apply)
    expect(apply).toHaveBeenCalledOnce()
    expect(start).not.toHaveBeenCalled()
  } finally {
    Reflect.deleteProperty(document, 'startViewTransition')
  }
})

it('animates the new root from the given origin and cleans up the marker', async () => {
  const apply = vi.fn()
  const root = document.documentElement
  const animate = vi.fn()
  let finish!: () => void
  const finished = new Promise<void>(resolve => { finish = resolve })
  const start = vi.fn((update: () => void) => {
    update()
    return { ready: Promise.resolve(), finished }
  })
  Object.defineProperty(root, 'animate', { value: animate, configurable: true })
  Object.defineProperty(document, 'startViewTransition', { value: start, configurable: true })
  try {
    runThemeTransition(apply, { x: 30, y: 40 })
    expect(apply).toHaveBeenCalledOnce()
    expect(root).toHaveAttribute('data-ui-theme-transition')
    await Promise.resolve()
    expect(animate).toHaveBeenCalledWith(
      { clipPath: ['circle(0px at 30px 40px)', 'circle(50px at 30px 40px)'] },
      expect.objectContaining({ duration: 650, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' }),
    )
    finish()
    await finished
    expect(root).not.toHaveAttribute('data-ui-theme-transition')
  } finally {
    Reflect.deleteProperty(root, 'animate')
    Reflect.deleteProperty(document, 'startViewTransition')
  }
})
