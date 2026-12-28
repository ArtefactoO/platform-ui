import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DataTable, type ColumnDef, type SortingState } from './data-table'

const rows = [
  { id: 'a', name: 'Queue latency', group: 'Queue' },
  { id: 'b', name: 'Worker unavailable', group: 'Worker' },
  { id: 'c', name: 'Queue throughput', group: 'Queue' },
]
const columns: ColumnDef<(typeof rows)[number]>[] = [
  { accessorKey: 'name', header: 'Event' },
  { accessorKey: 'group', header: 'Source' },
]
const base = { label: 'Events', rows, columns, getRowId: ({ id }: (typeof rows)[number]) => id }

describe('data table controls', () => {
  it('uses the initial sort and delegates controlled updates to the caller', async () => {
    const changed = vi.fn()
    const descending: SortingState = [{ id: 'name', desc: true }]
    const { rerender } = render(<DataTable {...base} defaultSorting={descending} />)
    const header = screen.getByRole('columnheader', { name: 'Event' })
    expect(header).toHaveAttribute('aria-sort', 'descending')
    const ascending: SortingState = [{ id: 'name', desc: false }]
    rerender(<DataTable {...base} sorting={ascending} onSortingChange={changed} />)
    expect(header).toHaveAttribute('aria-sort', 'ascending')
    await userEvent.click(within(header).getByRole('button'))
    expect(changed).toHaveBeenCalledOnce()
    expect(changed.mock.calls[0][0](ascending)).toEqual(descending)
    expect(header).toHaveAttribute('aria-sort', 'ascending')
    rerender(<DataTable {...base} sorting={descending} />)
    expect(header).toHaveAttribute('aria-sort', 'descending')
  })

  it('expands groups through a separate control and activates only leaf rows', async () => {
    const user = userEvent.setup()
    const select = vi.fn()
    const link = vi.fn()
    const withAction: typeof columns = [...columns, {
      id: 'action', header: 'Actions',
      cell: ({ row }) => <button onClick={link}>Inspect {row.original.name}</button>,
    }]
    render(<DataTable
      {...base} columns={withAction} grouping={['group']} selectedRowId="a"
      onRowClick={select} density="comfortable"
    />)
    const expand = screen.getByRole('button', { name: /Queue\s*2/, expanded: false })
    expect(expand).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('Queue latency')).not.toBeInTheDocument()
    await user.click(expand)

    const row = screen.getByRole('row', { name: /Queue latency/ })
    expect(row).toHaveAttribute('aria-selected', 'true')
    expect(within(row).getByRole('cell', { name: 'Queue latency' })).toHaveClass('h-12')
    row.focus()
    await user.keyboard('{Enter}')
    expect(select).toHaveBeenCalledExactlyOnceWith(rows[0])
    await user.click(within(row).getByRole('button'))
    expect(link).toHaveBeenCalledOnce()
    expect(select).toHaveBeenCalledOnce()
    await user.click(screen.getByRole('button', { name: /Queue\s*2/, expanded: true }))
    expect(row).not.toBeInTheDocument()
  })

  it('uses filtered rows supplied by the caller when grouping and sorting', async () => {
    const { rerender } = render(<DataTable {...base} defaultSorting={[{ id: 'name', desc: true }]} />)
    const filteredRows = rows.filter(row => row.group === 'Queue')
    rerender(<DataTable {...base} rows={filteredRows} grouping={['group']}
      defaultSorting={[{ id: 'name', desc: true }]} />)
    await userEvent.click(screen.getByRole('button', { name: /Queue\s*2/, expanded: false }))

    expect(screen.getAllByRole('cell').map(cell => cell.textContent)).toEqual([
      'Queue2', 'Queue throughput', 'Queue', 'Queue latency', 'Queue',
    ])
    expect(screen.queryByText('Worker unavailable')).not.toBeInTheDocument()
  })

  it('keeps virtual headers sticky and reports full row count', () => {
    const allRows = Array.from({ length: 100 }, (_, index) => ({ id: String(index), group: 'Queue', name: `Event ${index}` }))
    render(<DataTable {...base} rows={allRows} virtual={{ height: 220, rowHeight: 36 }} />)
    expect(screen.getByRole('table')).toHaveAttribute('aria-rowcount', '101')
    expect(screen.getByRole('columnheader', { name: 'Event' }).closest('thead')).toHaveClass('sticky', 'top-0', 'z-10')
    expect(screen.getAllByRole('row').length).toBeLessThan(101)
  })
})
