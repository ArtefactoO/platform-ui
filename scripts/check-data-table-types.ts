import type { ReactElement } from 'react'
import { TableRow, type ColumnDef, type DataTableProps, type SortingState, type TableRowProps } from '@sintezza/platform-ui-react'

export const Row: (props: TableRowProps) => ReactElement = TableRow

export type R = { id: string }
const a: ColumnDef<R> = { accessorKey: 'id', header: ({ column }) => String(column.getCanFilter()) }
const b: ColumnDef<R> = { accessorKey: 'id', header: ({ column }) => String(column.getSize()) }
const c: ColumnDef<R> = { accessorKey: 'id', header: 'ID', cell: ({ row }) => String(row.getIsSelected()) }

export { a, b, c }

export const persistedTable = {
  label: 'Entries',
  busy: true,
  rows: [{ id: '1' }],
  columns: [a, b, c],
  getRowId: ({ id }) => id,
  enableColumnResizing: true,
  persistKey: 'entries',
  onSortingChange: update => {
    const current: SortingState = [{ id: 'id', desc: false }]
    const next: SortingState = typeof update === 'function' ? update(current) : update
    void next
  },
} satisfies DataTableProps<R>
