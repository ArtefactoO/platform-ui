import { useState } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Dialog } from './dialog'
import { MultiCombobox } from './multi-combobox'

const options = [
  { value: 'read', label: 'Журнал', keywords: ['log'] },
  { value: 'metrics', label: 'Метрики' },
  { value: 'manage', label: 'Управление', disabled: true },
]

function Example({ onChange }: { onChange?: (value: ReadonlySet<string>) => void }) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set(['manage']))
  return <MultiCombobox label="Права" selected={selected} options={options} onChange={next => {
    setSelected(next)
    onChange?.(next)
  }} />
}

describe('MultiCombobox', () => {
  it('filters by keyword and selects multiple items while keeping disabled selections', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    render(<Example onChange={change} />)
    const input = screen.getByRole('combobox', { name: 'Права' })
    await user.click(input)
    await user.type(input, 'log')
    expect(screen.queryByRole('option', { name: 'Метрики' })).toBeNull()
    await user.click(screen.getByRole('option', { name: 'Журнал' }))
    expect(change).toHaveBeenLastCalledWith(new Set(['manage', 'read']))
    await user.clear(input)
    await user.click(await screen.findByRole('option', { name: 'Метрики' }))
    expect(change).toHaveBeenLastCalledWith(new Set(['manage', 'read', 'metrics']))
    expect(screen.getByRole('option', { name: 'Управление' })).toHaveAttribute('aria-disabled', 'true')
  })

  it('closes the list on Escape before dismissing the containing modal', async () => {
    const user = userEvent.setup()
    const close = vi.fn()
    render(<Dialog open title="Редактор" onClose={close}><Example /></Dialog>)
    const input = screen.getByRole('combobox', { name: 'Права' })
    await user.click(input)
    expect(await screen.findByRole('listbox')).toBeVisible()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(input).toHaveAttribute('aria-expanded', 'false'))
    expect(close).not.toHaveBeenCalled()
  })
})
