import { renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'
import { useTabBadge } from './themed-favicon'

it('replaces the count prefix and restores the base title without canvas', () => {
  const { rerender, unmount } = renderHook(({ count }) => useTabBadge({
    count, baseTitle: 'Overview', favicon: { baseSrc: '/icon.png' },
  }), { initialProps: { count: 7 } })
  expect(document.title).toBe('(7) Overview')
  rerender({ count: 120 })
  expect(document.title).toBe('(99+) Overview')
  rerender({ count: 0 })
  expect(document.title).toBe('Overview')
  rerender({ count: 2 })
  unmount()
  expect(document.title).toBe('Overview')
})
