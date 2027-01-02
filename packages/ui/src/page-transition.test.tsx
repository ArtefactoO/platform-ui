import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MOTION_TRANSITION, MOTION_VARIANTS, PageTransition } from './motion'

afterEach(() => {
  vi.unstubAllGlobals()
  delete document.documentElement.dataset.motion
})

function Page({ routeKey }: { routeKey: string }) {
  return <PageTransition routeKey={routeKey} className="example"><button>Filter</button><p>{routeKey}</p></PageTransition>
}

it('applies the entrance on a route change while preserving focused controls', async () => {
  const { rerender, container } = render(<Page routeKey="queue" />)
  const surface = container.firstElementChild
  const filter = screen.getByRole('button', { name: 'Filter' })
  filter.focus()
  rerender(<Page routeKey="history" />)
  expect(screen.getByText('history')).toBeInTheDocument()
  expect(filter).toHaveFocus()
  expect(container.firstElementChild).toBe(surface)
  expect(surface).toHaveClass('example')
  await waitFor(() => expect(Number(getComputedStyle(surface!).opacity)).toBeLessThan(1), { interval: 10 })
  await waitFor(() => expect(surface).toHaveStyle({ opacity: '1' }))
  expect(MOTION_VARIANTS.page.hidden).toEqual({ opacity: 0, y: 4 })
  expect(MOTION_TRANSITION.page.duration).toBeGreaterThan(0)
})

it('shows the new section immediately with reduced motion', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  const { rerender, container } = render(<Page routeKey="queue" />)
  rerender(<Page routeKey="history" />)
  expect(container.firstElementChild).toHaveStyle({ opacity: '1' })
  expect(screen.getByText('history')).toBeVisible()
})
