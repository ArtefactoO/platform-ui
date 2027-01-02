import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { StageProgress } from './stage-progress'

it('labels and describes the default progress and paints it with the requested token', () => {
  render(<StageProgress label="Проверка" reason="Проверяем результат" tone="warning" />)
  const track = screen.getByRole('progressbar', { name: 'Проверка' })
  expect(track).toHaveAccessibleDescription('Проверяем результат')
  expect(track).toHaveAttribute('aria-valuenow', '28')
  const fill = track.querySelector<HTMLElement>('[data-slot="stage-progress-fill"]')
  expect(fill?.style.width).toBe('28%')
  expect(fill?.style.backgroundColor).toBe('var(--warn)')
})

it.each([[-10, '0'], [112, '100'], [NaN, '28'], [0, '0']])('normalizes %s to %s', (value, expected) => {
  render(<StageProgress label="Checking" value={value} />)
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', expected)
})

it('preserves the phase and reason when the track is hidden', () => {
  render(<StageProgress label={<b>Bekor qilindi</b>} reason="Navbat yopildi" showTrack={false} />)
  expect(screen.getByText('Bekor qilindi')).toBeVisible()
  expect(screen.getByText('Navbat yopildi')).toBeVisible()
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
})
