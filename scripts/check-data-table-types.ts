import type { ColumnDef } from '@sintezza/platform-ui-react'

export type R = { id: string }
const a: ColumnDef<R> = { accessorKey: 'id', header: ({ column }) => String(column.getCanFilter()) }
const b: ColumnDef<R> = { accessorKey: 'id', header: ({ column }) => String(column.getSize()) }
const c: ColumnDef<R> = { accessorKey: 'id', header: 'ID', cell: ({ row }) => String(row.getIsSelected()) }

export { a, b, c }
