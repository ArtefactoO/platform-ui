import { createRef } from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CopyButton } from './copy-button'
import { Checkbox } from './toggles'
import { DataTable, type DataTableHandle, type ColumnDef, type SortingState } from './data-table'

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
  it.each([
    [undefined, 'Нет данных'],
    ['No matching events', 'No matching events'],
  ])('centers the empty message for empty=%s', (empty, message) => {
    render(<DataTable {...base} rows={[]} empty={empty} />)

    const text = screen.getByText(message)
    expect(text).toHaveClass('sticky', 'start-0', 'text-center')
    expect(screen.getByRole('region')).toContainElement(text)
    expect(screen.getByRole('table')).not.toContainElement(text)
  })

  it('keeps a custom empty element in the scroll region beside the table', () => {
    render(<DataTable {...base} rows={[]} empty={<strong>Custom empty state</strong>} />)

    const empty = screen.getByText('Custom empty state')
    expect(empty.parentElement).toHaveClass('sticky', 'start-0', 'text-center')
    expect(screen.getByRole('region')).toContainElement(empty)
    expect(screen.queryByRole('cell')).not.toBeInTheDocument()
  })

  it('anchors live copy announcements inside the horizontal scroll container', () => {
    render(<DataTable {...base} columns={[...columns, {
      id: 'copy', header: 'Copy',
      cell: ({ row }) => <CopyButton value={row.original.name} />,
    }]} />)
    const region = screen.getByRole('region', { name: 'Events' })
    expect(region).toHaveClass('relative', 'overflow-x-auto')
    for (const live of within(region).getAllByRole('status')) {
      expect(live.parentElement).toHaveClass('relative', 'inline-flex')
    }
  })

  it('selects sorted visible rows by physical keys and keeps open and clear separate', () => {
    const select = vi.fn()
    const open = vi.fn()
    const clear = vi.fn()
    render(<DataTable {...base} keyboardNavigation onRowSelect={select} onRowClick={open} onClearSelection={clear}
      defaultSorting={[{ id: 'name', desc: false }]} />)
    const region = screen.getByRole('region')
    region.focus()
    fireEvent.keyDown(region, { key: 'ArrowDown', code: 'ArrowDown' })
    expect(select).toHaveBeenLastCalledWith(rows[0])
    fireEvent.keyDown(region, { key: 'о', code: 'KeyJ' })
    expect(select).toHaveBeenLastCalledWith(rows[2])
    expect(screen.getByRole('row', { name: /Queue throughput/ })).toHaveAttribute('aria-selected', 'true')
    expect(open).not.toHaveBeenCalled()
    fireEvent.keyDown(region, { key: 'Enter', code: 'Enter' })
    expect(open).toHaveBeenCalledExactlyOnceWith(rows[2])
    fireEvent.keyDown(region, { key: 'Escape', code: 'Escape' })
    expect(clear).toHaveBeenCalledOnce()
  })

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

describe('table preferences', () => {
  it('restores valid widths and sorting, filters obsolete IDs, and saves keyboard resizing', async () => {
    const key = 'platform-ui:table:events'
    localStorage.setItem(key, JSON.stringify({
      sorting: [{ id: 'removed', desc: false }, { id: 'name', desc: true }, { id: 'group', desc: 'bad' }],
      columnSizing: { name: 234, group: 'bad', removed: 99 },
    }))
    const table = <DataTable {...base} persistKey="events" enableColumnResizing />
    const { unmount } = render(table)
    const resize = screen.getByRole('separator', { name: /Event/ })
    expect(resize).toHaveAttribute('aria-valuenow', '234')
    expect(screen.getByRole('columnheader', { name: /Event/ })).toHaveAttribute('aria-sort', 'descending')
    // Keyboard commands run on the focused resize handle.
    resize.focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(resize).toHaveAttribute('aria-valuenow', '242')
    expect(JSON.parse(localStorage.getItem(key)!)).toEqual({
      sorting: [{ id: 'name', desc: true }], columnSizing: { name: 242 },
    })
    unmount()
    render(table)
    expect(screen.getByRole('separator', { name: /Event/ })).toHaveAttribute('aria-valuenow', '242')
    localStorage.removeItem(key)
  })

  it('keeps controlled sorting authoritative even with an invalid persisted value or storage failure', async () => {
    const key = 'platform-ui:table:controlled'
    localStorage.setItem(key, '{bad-json')
    const save = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Storage full', 'QuotaExceededError')
    })
    try {
      const changed = vi.fn()
      render(<DataTable {...base} persistKey="controlled" sorting={[{ id: 'name', desc: false }]}
        onSortingChange={changed} />)
      const header = screen.getByRole('columnheader', { name: 'Event' })
      await userEvent.click(within(header).getByRole('button'))
      expect(changed).toHaveBeenCalledOnce()
      expect(header).toHaveAttribute('aria-sort', 'ascending')
      expect(screen.queryByRole('separator')).not.toBeInTheDocument()
    } finally {
      save.mockRestore()
      localStorage.removeItem(key)
    }
  })
})

it.each([undefined, 108])('clamps a narrow stored width before rendering and persisting (%s)', async minSize => {
  const key = 'platform-ui:table:narrow'
  localStorage.setItem(key, JSON.stringify({ columnSizing: { name: 20 } }))
  try {
    const narrow = [{ ...columns[0], minSize }, columns[1]]
    render(<DataTable {...base} columns={narrow} persistKey="narrow" enableColumnResizing />)
    const handle = screen.getByRole('separator', { name: /Event/ })
    expect(handle).toHaveAttribute('aria-valuenow', String(minSize ?? 96))
    await userEvent.click(screen.getByRole('button', { name: 'Event' }))
    handle.focus()
    await userEvent.keyboard('{ArrowLeft}')
    expect(handle).toHaveAttribute('aria-valuenow', String(minSize ?? 96))
    expect(JSON.parse(localStorage.getItem(key)!)).toEqual({
      columnSizing: { name: minSize ?? 96 }, sorting: [{ id: 'name', desc: false }],
    })
  } finally { localStorage.removeItem(key) }
})

it('lets embedded actions work without activating their row, including a checkbox label', async () => {
  const user = userEvent.setup()
  const open = vi.fn()
  const select = vi.fn()
  const checked = vi.fn()
  const action = vi.fn()
  const copied = vi.fn().mockResolvedValue(undefined)
  const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockImplementation(copied)
  try {
    render(<DataTable {...base} rows={[rows[0]]} keyboardNavigation onRowClick={open} onRowSelect={select} columns={[
      ...columns,
      { id: 'actions', header: 'Actions', cell: () => <>
        <Checkbox label="Select event" onCheckedChange={checked} />
        <CopyButton value="Queue latency" label="Copy event" />
        <button type="button" onClick={action}>Inspect event</button>
      </> },
    ]} />)
    const row = screen.getByRole('row', { name: /Queue latency/ })
    expect(row).toHaveAttribute('tabindex', '-1')
    await user.click(screen.getByText('Select event'))
    await user.click(screen.getByRole('checkbox', { name: 'Select event' }))
    await user.click(screen.getByRole('button', { name: 'Copy event' }))
    await user.click(screen.getByRole('button', { name: 'Inspect event' }))
    expect(checked.mock.calls).toEqual([[true], [false]])
    expect(copied).toHaveBeenCalledExactlyOnceWith('Queue latency')
    expect(action).toHaveBeenCalledOnce()
    expect(open).not.toHaveBeenCalled()
    expect(select).not.toHaveBeenCalled()
    await user.click(screen.getByRole('cell', { name: 'Queue latency' }))
    expect(open).toHaveBeenCalledExactlyOnceWith(rows[0])
    expect(select).toHaveBeenCalledExactlyOnceWith(rows[0])
  } finally { writeText.mockRestore() }
})

describe('row activation and chevrons', () => {
  it('opens and selects only for ordinary clicks or row keyboard activation', () => {
    const open = vi.fn()
    const select = vi.fn()
    const action = vi.fn()
    const { container } = render(<div tabIndex={0}><DataTable {...base} rows={rows.slice(0, 1)}
      onRowClick={open} onRowSelect={select} keyboardNavigation columns={[...columns, {
        id: 'actions', header: 'Actions', cell: () => <>
          <button onClick={action}><span>Copy</span></button>
          <a href="#details">Details</a>
          <input type="checkbox" aria-label="Mark" />
          <span data-row-click-ignore><span>Ignore</span></span>
          <span role="switch" aria-checked="false">Toggle</span>
          <details><summary>Expand</summary></details>
          <span onClick={event => event.preventDefault()}>Prevented</span>
        </>,
      }]} /></div>)
    const row = container.querySelector<HTMLTableRowElement>('tbody tr')!
    for (const text of ['Copy', 'Details', 'Ignore', 'Toggle', 'Expand', 'Prevented']) {
      fireEvent.click(screen.getByText(text))
    }
    const checkbox = screen.getByRole('checkbox')
    fireEvent.click(checkbox)
    expect(checkbox).toBeChecked()
    expect(action).toHaveBeenCalledOnce()
    expect(open).not.toHaveBeenCalled()
    expect(select).not.toHaveBeenCalled()

    row.focus()
    fireEvent.keyDown(row, { key: 'Enter' })
    fireEvent.keyDown(row, { key: ' ' })
    fireEvent.click(screen.getByText(rows[0].name))
    expect(open.mock.calls).toEqual([[rows[0]], [rows[0]], [rows[0]]])
    expect(select.mock.calls).toEqual(open.mock.calls)
  })

  it('skips clicks on a text selection intersecting the row', () => {
    const open = vi.fn()
    const { container } = render(<><p>Outside table</p><DataTable {...base} onRowClick={open} /></>)
    const cell = screen.getByText(rows[0].name)
    const selection = window.getSelection()!
    const range = document.createRange()
    try {
      selection.removeAllRanges()
      range.selectNodeContents(cell.firstChild!)
      selection.addRange(range)
      expect(selection.toString()).toBe(rows[0].name)
      fireEvent.click(cell)
      expect(open).not.toHaveBeenCalled()

      selection.removeAllRanges()
      range.selectNodeContents(container.querySelector('p')!.firstChild!)
      selection.addRange(range)
      fireEvent.click(cell)
      expect(open).toHaveBeenCalledExactlyOnceWith(rows[0])
    } finally {
      selection.removeAllRanges()
    }
  })

  it('adds a hidden, fixed-width column and spans it in loading, empty and group rows', () => {
    const props = { ...base, onRowClick: vi.fn(), rowChevron: true, enableColumnResizing: true }
    const { container, rerender } = render(<DataTable {...props} />)
    expect(container.querySelectorAll('thead th')).toHaveLength(3)
    expect(container.querySelector('thead th:last-child')).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelector('tbody td:last-child svg')).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelector('tbody td:last-child')).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelectorAll('col')).toHaveLength(3)
    expect(container.querySelector('col:last-child')).toHaveStyle({ width: '28px' })
    expect(screen.getAllByRole('separator')).toHaveLength(2)

    rerender(<DataTable {...props} state={{ kind: 'loading' }} />)
    expect(container.querySelector('tbody td')).toHaveAttribute('colspan', '3')
    rerender(<DataTable {...props} rows={[]} />)
    expect(container.querySelector('tbody td')).toHaveAttribute('colspan', '3')
    expect(screen.getByText('Нет данных')).toBeVisible()
    rerender(<DataTable {...props} grouping={['group']} />)
    const grouped = screen.getAllByRole('button', { expanded: false })[0].closest('tr')!
    expect(grouped.cells).toHaveLength(1)
    expect(grouped.cells[0].colSpan).toBe(3)
  })

  it('fills its container while preserving the explicit resized table width', () => {
    const { rerender } = render(<DataTable {...base} enableColumnResizing />)
    const table = screen.getByRole('table')
    expect(table).toHaveStyle({ minWidth: '100%' })
    const handle = screen.getAllByRole('separator')[0]
    const before = parseFloat(table.style.width)
    fireEvent.keyDown(handle, { key: 'ArrowRight' })
    expect(table).toHaveStyle({ width: `${before + 8}px`, minWidth: '100%' })
    rerender(<DataTable {...base} />)
    expect(table.style.minWidth).toBe('100%')
  })

  it('uses the last column to fill the viewport while resizing the middle column', () => {
    const clientWidth = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1158)
    try {
      const sized: typeof columns = [
        { ...columns[0], size: 96 }, { ...columns[1], size: 120 }, { id: 'notes', header: 'Notes', size: 120 },
      ]
      const { container } = render(<DataTable {...base} columns={sized} enableColumnResizing rowChevron onRowClick={vi.fn()} />)
      const widths = () => Array.from(container.querySelectorAll('col'), col => col.style.width)
      expect(widths()).toEqual(['96px', '120px', '914px', '28px'])
      fireEvent.keyDown(screen.getAllByRole('separator')[1], { key: 'ArrowRight' })
      expect(widths()).toEqual(['96px', '128px', '906px', '28px'])
      expect(screen.getByRole('table')).toHaveStyle({ width: '1158px' })
    } finally {
      clientWidth.mockRestore()
    }
  })

  it('resizes the last column from its visible width and announces that width', () => {
    const clientWidth = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(400)
    try {
      const sized = [{ ...columns[0], size: 100 }, { ...columns[1], size: 120, maxSize: 340 }]
      const { container } = render(<DataTable {...base} columns={sized} enableColumnResizing />)
      const handle = screen.getByRole('separator', { name: /Source/ })
      const lastColumn = container.querySelectorAll('col')[1]
      const expectWidth = (width: number) => {
        expect(lastColumn).toHaveStyle({ width: `${width}px` })
        expect(handle).toHaveAttribute('aria-valuenow', String(width))
      }

      expectWidth(300)
      expect(handle).toHaveAttribute('aria-valuemin', '300')
      fireEvent.keyDown(handle, { key: 'ArrowLeft' })
      expectWidth(300)
      fireEvent.keyDown(handle, { key: 'ArrowRight' })
      expectWidth(308)
      fireEvent.doubleClick(handle)
      expectWidth(300)
      fireEvent.mouseDown(handle, { clientX: 390 })
      fireEvent.mouseUp(document, { clientX: 410 })
      expectWidth(320)
    } finally {
      clientWidth.mockRestore()
    }
  })

  it('preserves the last column preference on click and persists a drag from the visible width', () => {
    const clientWidth = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(390)
    const persistKey = 'zero-drag'
    const storageKey = 'platform-ui:table:' + persistKey
    localStorage.setItem(storageKey, JSON.stringify({ columnSizing: { group: 130 } }))
    const onColumnSizingChange = vi.fn()
    try {
      const sized = [{ ...columns[0], size: 100 }, { ...columns[1], size: 120 }]
      render(<DataTable {...base} columns={sized} enableColumnResizing persistKey={persistKey}
        onColumnSizingChange={onColumnSizingChange} />)
      const handle = screen.getByRole('separator', { name: /Source/ })
      const saved = () => JSON.parse(localStorage.getItem(storageKey)!).columnSizing
      expect(handle).toHaveAttribute('aria-valuenow', '290')
      fireEvent.mouseDown(handle, { clientX: 380 })
      fireEvent.mouseUp(document, { clientX: 380 })
      expect(onColumnSizingChange).not.toHaveBeenCalled()
      expect(saved()).toEqual({ group: 130 })
      fireEvent.mouseDown(handle, { clientX: 380 })
      fireEvent.mouseMove(document, { clientX: 400 })
      fireEvent.mouseUp(document, { clientX: 400 })
      expect(onColumnSizingChange).toHaveBeenCalledOnce()
      expect(handle).toHaveAttribute('aria-valuenow', '310')
      expect(saved()).toEqual({ group: 310 })
    } finally {
      clientWidth.mockRestore()
      localStorage.removeItem(storageKey)
    }
  })

  it('moves from a programmatically focused row when no row has been selected', async () => {
    const user = userEvent.setup()
    const ref = createRef<DataTableHandle>()
    const selected = vi.fn()
    render(<DataTable {...base} ref={ref} keyboardNavigation onRowSelect={selected} />)
    const [, , second, third] = screen.getAllByRole('row')
    ref.current!.focusRow(rows[1].id)
    expect(second).toHaveFocus()
    expect(selected).not.toHaveBeenCalled()
    await user.keyboard('{ArrowDown}')
    expect(selected).toHaveBeenCalledExactlyOnceWith(rows[2])
    expect(third).toHaveFocus()
  })

  it('focuses a plain row by ID and leaves focus in place for an unknown ID', () => {
    const ref = createRef<DataTableHandle>()
    render(<DataTable {...base} ref={ref} />)
    const row = screen.getAllByRole('row')[1]
    ref.current!.focusRow(row.dataset.rowId!)
    expect(row).toHaveFocus()
    ref.current!.focusRow('unknown')
    expect(row).toHaveFocus()
  })

  it('limits the empty-state content inside the spanning cell to the viewport width', () => {
    const clientWidth = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(283)
    try {
      render(<DataTable {...base} rows={[]} empty={<strong>Custom empty state</strong>}
        enableColumnResizing rowChevron onRowClick={vi.fn()} />)
      const content = screen.getByText('Custom empty state')
      expect(content.parentElement).toHaveClass('sticky', 'start-0', 'text-center')
      expect(content.parentElement).toHaveStyle({ width: '283px' })
      expect(content.closest('td')).toHaveAttribute('colspan', '3')
    } finally {
      clientWidth.mockRestore()
    }
  })

  it('keeps the existing columns when omitted or when there is no row action', () => {
    const { container, rerender } = render(<DataTable {...base} onRowClick={vi.fn()} />)
    expect(container.querySelectorAll('thead th')).toHaveLength(2)
    expect(container.querySelectorAll('tbody tr:first-child td')).toHaveLength(2)
    rerender(<DataTable {...base} rowChevron />)
    expect(container.querySelectorAll('thead th')).toHaveLength(2)
    expect(container.querySelectorAll('tbody tr:first-child td')).toHaveLength(2)
  })
})

it('leaves nested keyboard controls alone when a different row is selected', () => {
  const open = vi.fn()
  const select = vi.fn()
  const nested = {
    id: 'details',
    header: 'Details',
    cell: ({ row }: { row: { original: typeof rows[number] } }) => row.original.id === rows[0].id ? <>
      <details><summary>More</summary></details>
      <span tabIndex={0} data-row-click-ignore>Custom action</span>
    </> : null,
  }
  render(<DataTable {...base} rows={rows.slice(0, 2)} columns={[...columns, nested]}
    keyboardNavigation selectedRowId={rows[1].id} onRowClick={open} onRowSelect={select} />)

  for (const value of ['More', 'Custom action']) {
    const control = screen.getByText(value)
    control.focus()
    expect(fireEvent.keyDown(control, { key: 'Enter', code: 'Enter' })).toBe(true)
  }
  expect(open).not.toHaveBeenCalled()
  expect(select).not.toHaveBeenCalled()

  const first = screen.getByText(rows[0].name).closest('tr')!
  first.focus()
  fireEvent.keyDown(first, { key: 'Enter', code: 'Enter' })
  fireEvent.keyDown(first, { key: ' ', code: 'Space' })
  expect(open.mock.calls).toEqual([[rows[0]], [rows[0]]])
  const region = screen.getByRole('region')
  region.focus()
  fireEvent.keyDown(region, { key: 'Enter', code: 'Enter' })
  expect(open).toHaveBeenLastCalledWith(rows[1])
  expect(open).toHaveBeenCalledTimes(3)
})

it('marks a background refresh busy and preserves the rendered rows', () => {
  const { rerender } = render(<DataTable {...base} />)
  const region = screen.getByRole('region', { name: 'Events' })
  const cell = screen.getByRole('cell', { name: 'Queue latency' })
  expect(region).not.toHaveAttribute('aria-busy')
  rerender(<DataTable {...base} busy state={{ kind: 'loading' }} />)
  expect(region).toHaveAttribute('aria-busy', 'true')
  expect(cell.closest('tbody')).toHaveClass('opacity-60')
  expect(screen.getByRole('cell', { name: 'Queue latency' })).toBe(cell)
  rerender(<DataTable {...base} />)
  expect(region).not.toHaveAttribute('aria-busy')
  expect(cell.closest('tbody')).not.toHaveClass('opacity-60')
})
