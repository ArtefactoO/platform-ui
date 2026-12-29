import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import { describe, expect, it, vi } from 'vitest'
import { CommandPalette } from './command-palette'
import { Card } from './card'
import { DataTable, type DataTableState } from './data-table'
import { FilterBar } from './filter-bar'
import { StatusBadge } from './status-badge'
import { Timeline } from './timeline'
import { createI18n } from './i18n'

const fixture = [{ name: 'Gamma' }, { name: 'Alpha' }, { name: 'Beta' }]

function ExampleTable({ state, rows = fixture, embedded }: {
  state?: DataTableState
  rows?: typeof fixture
  embedded?: boolean
}) {
  return (
    <DataTable
      label="Events" rows={rows} columns={[{ accessorKey: 'name', header: 'Event' }]}
      getRowId={({ name }) => name} state={state} embedded={embedded}
    />
  )
}

describe('operational primitives', () => {
  it('embeds a scrollable table without drawing a second surface inside its Card', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Card><ExampleTable embedded /></Card>)
    const region = screen.getByRole('region', { name: 'Events' })
    expect(region).toHaveClass('overflow-x-auto', 'overscroll-x-contain', 'focus-visible:outline-focus')
    for (const surface of ['rounded-lg', 'border', 'bg-panel']) expect(region).not.toHaveClass(surface)
    expect(region.parentElement).toHaveClass('border', 'bg-panel')
    await user.tab()
    expect(region).toHaveFocus()
    await user.tab()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('columnheader', { name: 'Event' })).toHaveAttribute('aria-sort', 'ascending')

    rerender(<Card><ExampleTable embedded state={{ kind: 'error', message: 'Network error' }} /></Card>)
    const error = screen.getByRole('alert')
    expect(error).toHaveTextContent('Network error')
    expect(error).toHaveClass('rounded-none', 'border-0', 'bg-transparent')

    rerender(<Card><ExampleTable /></Card>)
    expect(screen.getByRole('region', { name: 'Events' })).toHaveClass('rounded-lg', 'border', 'bg-panel')
  })

  it('sorts a table from the keyboard and exposes the direction on its header', async () => {
    const user = userEvent.setup()
    render(<ExampleTable />)
    const header = screen.getByRole('columnheader', { name: 'Event' })
    const button = within(header).getByRole('button')
    button.focus()
    await user.keyboard('{Enter}')
    expect(header).toHaveAttribute('aria-sort', 'ascending')
    expect(screen.getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['Alpha', 'Beta', 'Gamma'])
    await user.keyboard(' ')
    expect(header).toHaveAttribute('aria-sort', 'descending')
  })

  it('distinguishes loading, empty and failed data and supports retry', async () => {
    const retry = vi.fn()
    const { rerender } = render(<ExampleTable rows={[]} state={{ kind: 'loading' }} />)
    expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('status')).toHaveTextContent('Загрузка данных')
    rerender(<ExampleTable rows={[]} />)
    expect(screen.getByText('Нет данных')).toBeVisible()
    rerender(<ExampleTable state={{ kind: 'error', message: 'Network error', onRetry: retry }} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Network error')
    await userEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    expect(retry).toHaveBeenCalledOnce()
  })

  it('restores focus on Escape and runs a searched command from the keyboard', async () => {
    const user = userEvent.setup()
    const run = vi.fn()
    render(<CommandPalette shortcut="Control+k" commands={[{ id: 'events', label: 'Open events', onSelect: run }]} />)
    const trigger = screen.getByRole('button', { name: 'Команды' })
    trigger.focus()
    await user.keyboard('{Control>}k{/Control}')
    let dialog = await screen.findByRole('dialog', { name: 'Команды' })
    expect(within(dialog).getByRole('combobox')).toHaveFocus()
    await user.keyboard('{Escape}')
    await vi.waitFor(() => expect(trigger).toHaveFocus())
    await user.keyboard('?')
    expect(await screen.findByRole('dialog', { name: 'Горячие клавиши' })).toHaveAttribute('data-state', 'open')
    await user.keyboard('{Escape}')
    await user.click(trigger)
    dialog = await screen.findByRole('dialog', { name: 'Команды' })
    await user.type(within(dialog).getByRole('combobox'), 'Open')
    await user.keyboard('{Enter}')
    expect(run).toHaveBeenCalledOnce()
  })

  it('labels filters, statuses and timeline with text and passes axe', async () => {
    const reset = vi.fn()
    const { container } = render(
      <main>
        <FilterBar label="Filters" result="1 result" onReset={reset}><input aria-label="Query" /></FilterBar>
        <ExampleTable />
        <StatusBadge tone="warning">Investigating</StatusBadge>
        <Timeline
          label="History"
          entries={[{
            id: 'evt', title: 'Detected', time: { dateTime: '2026-01-15T10:20:00Z', label: '10:20 UTC' },
          }]}
        />
      </main>,
    )
    expect(screen.getByRole('group', { name: 'Filters' })).toBeVisible()
    expect(screen.getByRole('list', { name: 'History' })).toHaveTextContent('Detected')
    expect(screen.getByText('10:20 UTC')).toHaveAttribute('datetime', '2026-01-15T10:20:00Z')
    expect(screen.getByText('Investigating')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Сбросить фильтры' }))
    expect(reset).toHaveBeenCalledOnce()
    expect((await axe(container, { rules: { 'color-contrast': { enabled: false } } })).violations).toEqual([])
  })

  it('persists language and uses it in controls supplied by the library', async () => {
    const storageKey = 'test-language'
    localStorage.removeItem(storageKey)
    const { Provider, LanguageSelect } = createI18n({}, { storageKey, defaultLanguage: 'en' })
    const user = userEvent.setup()
    render(<Provider><LanguageSelect /><CommandPalette commands={[]} /></Provider>)
    const button = screen.getByRole('button', { name: 'Interface language' })
    button.focus()
    await user.keyboard('{ArrowDown}')
    await user.keyboard('{Enter}')
    expect(localStorage.getItem(storageKey)).toBe('ru')
    expect(screen.getByRole('button', { name: 'Команды' })).toBeVisible()
  })
})
