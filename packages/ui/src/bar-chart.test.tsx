import { useState } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { BarChart, type BarChartItem } from './bar-chart'

const items: readonly BarChartItem[] = [
  { id: 'api', label: 'API', value: 8 },
  { id: 'queue', label: 'Queue', value: 4 },
  { id: 'paused', label: 'Paused', value: 0 },
]

afterEach(() => {
  vi.restoreAllMocks()
})

it.each(['horizontal', 'vertical'] as const)('keeps %s selection and a zero target available to the keyboard', async orientation => {
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(400)
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(220)

  function Chart({ queueValue }: { queueValue: number }) {
    const [selectedId, setSelectedId] = useState<string | null>(null)
    const rows = items.map(item => ({ ...item, value: item.id === 'queue' ? queueValue : item.value }))
    return <>
      <button>Outside the chart</button>
      <BarChart label="Counts" items={rows} orientation={orientation} selectedId={selectedId} onSelect={setSelectedId} />
    </>
  }

  const { rerender } = render(<Chart queueValue={4} />)
  const bar = await screen.findByRole('button', { name: 'Queue, 4' })
  bar.focus()
  fireEvent.keyDown(bar, { key: 'Enter' })
  const selected = screen.getByRole('button', { name: 'Queue, 4', pressed: true })
  expect(selected).toHaveFocus()

  rerender(<Chart queueValue={0} />)
  const zero = await screen.findByRole('button', { name: 'Queue, 0', pressed: true })
  await waitFor(() => expect(zero).toHaveFocus())
  expect(zero.querySelector('circle[fill="transparent"]')).toHaveAttribute('r', '12')
  expect(zero.querySelector('path')).toBeNull()
  fireEvent.keyDown(zero, { key: ' ' })
  expect(screen.getByRole('button', { name: 'Queue, 0', pressed: false })).toHaveFocus()

  const outside = screen.getByRole('button', { name: 'Outside the chart' })
  outside.focus()
  rerender(<Chart queueValue={4} />)
  expect(outside).toHaveFocus()
})

it.each([
  { name: 'connected blur with no related target', stopBlur: false },
  { name: 'focus leaves without a React blur event', stopBlur: true },
])('does not restore focus after $name', async ({ stopBlur }) => {
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(400)
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(220)

  const onSelect = vi.fn()
  const { rerender } = render(<BarChart label="Counts" items={items} onSelect={onSelect} />)
  const queue = await screen.findByRole('button', { name: 'Queue, 4' })
  queue.focus()
  expect(queue).toHaveFocus()
  if (stopBlur) {
    queue.addEventListener('focusout', event => event.stopPropagation(), { once: true })
  }
  queue.blur()
  expect(document.body).toHaveFocus()

  const rows = items.map(item => ({ ...item, value: item.id === 'queue' ? 0 : item.value }))
  rerender(<BarChart label="Counts" items={rows} onSelect={onSelect} />)
  await screen.findByRole('button', { name: 'Queue, 0' })
  expect(queue.isConnected).toBe(false)
  expect(document.body).toHaveFocus()
})

it('highlights a read-only selected row without adding a control', () => {
  render(<BarChart label="Counts" items={items} view="table" selectedId="queue" />)
  expect(screen.getByRole('rowheader', { name: 'Queue' })).toHaveClass('bg-accent-soft', 'font-semibold')
  expect(screen.getByRole('rowheader', { name: 'API' })).not.toHaveClass('bg-accent-soft')
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

it.each([
  { orientation: 'horizontal', width: 820, count: 16 },
  { orientation: 'vertical', width: 300, count: 20 },
] as const)('keeps dense $orientation zero targets within their category', async ({ orientation, width, count }) => {
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(width)
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(220)
  const rows = Array.from({ length: count }, (_, index) => ({
    id: String(index),
    label: `Job${index}`,
    value: index === 0 ? 8 : 0,
  }))
  const { container } = render(<BarChart label="Counts" items={rows} orientation={orientation} onSelect={vi.fn()} />)
  await screen.findByRole('button', { name: 'Job1, 0' })
  const hitTargets = Array.from(container.querySelectorAll('circle[fill="transparent"]'))
  expect(hitTargets).toHaveLength(count - 1)
  const axis = orientation === 'horizontal' ? 'cy' : 'cx'
  const radii = hitTargets.map(circle => Number(circle.getAttribute('r')))
  expect(radii.every(radius => radius > 0)).toBe(true)
  hitTargets.slice(1).forEach((circle, index) => {
    const spacing = Math.abs(Number(circle.getAttribute(axis)) - Number(hitTargets[index].getAttribute(axis)))
    expect(radii[index] + radii[index + 1]).toBeLessThanOrEqual(spacing + 0.001)
  })
})
