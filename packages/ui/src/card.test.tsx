import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Card, StatTile } from './card'

describe('shared stable surfaces', () => {
  it('distinguishes an unavailable metric from a measured zero', () => {
    const { rerender } = render(<StatTile label="Подключения" value={null} />)
    expect(screen.getByLabelText('Нет актуальных данных')).toBeVisible()
    expect(screen.queryByText('0')).not.toBeInTheDocument()
    rerender(<StatTile label="Подключения" value={0} />)
    expect(screen.getByText('0')).toBeVisible()
    expect(screen.queryByLabelText('Нет актуальных данных')).not.toBeInTheDocument()
  })

  it('renders context below the value and tints a decorative icon with the metric tone', () => {
    const icon = <svg data-testid="metric-icon" />
    const { rerender } = render(<StatTile
      label="Срок действия"
      value={2}
      tone="warn"
      icon={icon}
      detail={<span>Истекают в течение недели</span>}
      note="Обновлено в 10:00"
      interactive
    />)
    const value = screen.getByText('2')
    const detail = screen.getByText('Истекают в течение недели')
    const note = screen.getByText('Обновлено в 10:00')
    const slot = screen.getByTestId('metric-icon').parentElement
    expect(value).toHaveClass('text-warn')
    expect(value.compareDocumentPosition(detail) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(detail.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(slot).toHaveAttribute('aria-hidden', 'true')
    expect(slot).toHaveClass('bg-warn-soft', 'text-warn')

    rerender(<StatTile label="Срок действия" value={0} tone="warn" icon={icon} detail={0} />)
    expect(slot).toHaveClass('bg-panel2', 'text-text')
    expect(screen.getAllByText('0')).toHaveLength(2)
    expect(note).not.toBeInTheDocument()
  })

  it('does not read layout or mutate lighting on pointer movement', () => {
    render(<Card>Состояние</Card>)

    const card = screen.getByText('Состояние')
    const measure = vi.spyOn(card, 'getBoundingClientRect')
    const updateStyle = vi.spyOn(card.style, 'setProperty')

    fireEvent.pointerMove(card, { clientX: 180, clientY: 120 })

    expect(measure).not.toHaveBeenCalled()
    expect(updateStyle).not.toHaveBeenCalled()
  })

  it('updates metric values immediately without moving the tile', () => {
    const { rerender } = render(<StatTile label="Подключения" value={2} interactive spotlight={false} />)
    const tile = screen.getByText('Подключения').parentElement!
    const measure = vi.spyOn(tile, 'getBoundingClientRect')
    fireEvent.pointerMove(tile, { clientX: 180, clientY: 120 })
    expect(measure).not.toHaveBeenCalled()
    expect(screen.getByText('2')).toBeVisible()

    rerender(<StatTile label="Подключения" value={10} interactive />)
    expect(screen.getByText('10')).toBeVisible()
    expect(screen.queryByText('2')).not.toBeInTheDocument()
  })
})

it('keeps formatted values verbatim and shows units only for an available value', () => {
  const { rerender } = render(<StatTile label="Size" value="12 / 15" unit="GB" tone="warn" animated />)
  expect(screen.getByText('12 / 15')).toHaveClass('tabular-nums', 'text-warn')
  expect(screen.getByText('GB')).toBeVisible()
  rerender(<StatTile label="Size" value={0} unit="GB" tone="warn" />)
  expect(screen.getByText('0')).toHaveClass('text-text')
  expect(screen.getByText('GB')).toBeVisible()
  rerender(<StatTile label="Size" value="" unit="GB" />)
  expect(screen.getByLabelText('Нет актуальных данных')).toBeVisible()
  expect(screen.queryByText('GB')).toBeNull()
})
