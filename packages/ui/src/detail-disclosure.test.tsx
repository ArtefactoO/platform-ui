import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DetailDisclosure } from './detail-disclosure'

const motionPreference = vi.hoisted(() => ({ reduced: false }))

vi.mock('./motion-preference', async (importOriginal) => ({
  ...await importOriginal<typeof import('./motion-preference')>(),
  useReducedMotion: () => motionPreference.reduced,
}))

beforeEach(() => {
  motionPreference.reduced = false
})

describe.each([false, true])('DetailDisclosure with reduced motion %s', (reduced) => {
  it('reveals full geometry immediately and collapses without leaving hidden controls', async () => {
    motionPreference.reduced = reduced
    const user = userEvent.setup()
    render(
      <DetailDisclosure label="Атрибуты" icon={null} summary="Атрибуты подключения">
        <button type="button">Копировать атрибуты</button>
      </DetailDisclosure>,
    )
    const toggle = screen.getByRole('button', { name: 'Атрибуты подключения' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await user.tab()
    expect(toggle).toHaveFocus()
    await user.keyboard('{Enter}')

    const content = document.getElementById(toggle.getAttribute('aria-controls') ?? '')
    expect(content).toContainElement(screen.getByRole('button', { name: 'Копировать атрибуты' }))
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(content?.style.height).toBe('')
    expect(content?.style.width).toBe('')
    expect(content?.style.transform).toBe('')
    expect(content).toHaveAttribute('data-expanded', 'true')
    expect(content).not.toHaveAttribute('inert')

    await user.keyboard('{Enter}')
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(toggle).toHaveFocus()
    expect(screen.queryByRole('button', { name: 'Копировать атрибуты' })).not.toBeInTheDocument()
    expect(content).toHaveAttribute('inert')
    expect(content).toHaveAttribute('data-expanded', 'false')
    await waitFor(() => expect(content?.firstChild).toBeEmptyDOMElement(), { timeout: 1_000 })
  })
})

it('renders default-expanded content immediately', () => {
  render(<DetailDisclosure label="Details" summary="Inspect" icon={null} defaultExpanded>
    <a href="/detail">Details link</a>
  </DetailDisclosure>)
  const toggle = screen.getByRole('button', { name: 'Inspect' })
  expect(toggle).toHaveAttribute('aria-expanded', 'true')
  expect(screen.getByRole('link')).toBeVisible()
})
