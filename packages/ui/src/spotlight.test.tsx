import { clearSpotlight, moveSpotlight, spotlightHandlers } from '@sintezza/platform-ui-react'
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Card, StatTile } from './card'
import { RadioOptionCard } from './radio-option-card'

afterEach(() => vi.unstubAllGlobals())

it.each([
  { pointerType: 'mouse', reducedMotion: false, updates: true },
  { pointerType: 'pen', reducedMotion: false, updates: true },
  { pointerType: 'touch', reducedMotion: false, updates: false },
  { pointerType: 'mouse', reducedMotion: true, updates: false },
])('handles $pointerType with a coarse primary pointer and reduced motion $reducedMotion', ({
  pointerType, reducedMotion, updates,
}) => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(pointer: coarse)' || (query === '(prefers-reduced-motion: reduce)' && reducedMotion),
  }))
  render(<article className="ui-spotlight" onPointerMove={moveSpotlight} onPointerLeave={clearSpotlight}>Card</article>)
  const card = screen.getByRole('article')
  fireEvent.pointerMove(card, { pointerType, clientX: 120, clientY: 72 })

  expect(card.getAttribute('data-spotlight')).toBe(updates ? 'active' : null)
  expect(card.style.getPropertyValue('--ui-spot-x')).toBe(updates ? '120px' : '')
  expect(card.style.getPropertyValue('--ui-spot-y')).toBe(updates ? '72px' : '')
  fireEvent.pointerOut(card, { pointerType })
  expect(card).not.toHaveAttribute('data-spotlight')
})

it.each([
  { name: 'custom card', surface: <article className="ui-spotlight" {...spotlightHandlers}>Custom</article> },
  { name: 'Card', surface: <Card spotlight>Card</Card> },
  { name: 'StatTile', surface: <StatTile label="Requests" value={71} spotlight /> },
  { name: 'RadioOptionCard', surface: <RadioOptionCard name="window" label="Last hour" hint="60 samples" checked onSelect={() => {}} /> },
])('clears activity on touch and pointer leave for $name', ({ surface }) => {
  const { container } = render(surface)
  const card = container.querySelector('.ui-spotlight')!

  fireEvent.pointerDown(card, { pointerType: 'touch' })
  expect(card).not.toHaveAttribute('data-spotlight')
  fireEvent.pointerMove(card, { pointerType: 'mouse' })
  expect(card).toHaveAttribute('data-spotlight', 'active')
  fireEvent.pointerDown(card, { pointerType: 'touch' })
  expect(card).not.toHaveAttribute('data-spotlight')
  fireEvent.pointerMove(card, { pointerType: 'pen' })
  expect(card).toHaveAttribute('data-spotlight', 'active')
  fireEvent.pointerMove(card, { pointerType: 'touch' })
  expect(card).not.toHaveAttribute('data-spotlight')
  fireEvent.pointerMove(card, { pointerType: 'mouse' })
  fireEvent.pointerOut(card, { pointerType: 'mouse' })
  expect(card).not.toHaveAttribute('data-spotlight')
})
