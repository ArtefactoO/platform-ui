import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button, DataTable, StatusBadge } from '@artefactoo/platform-ui-react'

function TableStates() {
  return (
    <main className="showcase">
      <DataTable
        label="Loading events" rows={[]} columns={[{ accessorKey: 'name', header: 'Event' }]}
        getRowId={String} state={{ kind: 'loading' }}
      />
      <DataTable label="Empty events" rows={[]} columns={[]} getRowId={String} />
      <DataTable
        label="Events with an error" rows={[]} columns={[]} getRowId={String}
        state={{ kind: 'error', message: 'Sample error for the table state.' }}
      />
    </main>
  )
}

export default { title: 'Components/States' } satisfies Meta
export const DataTableStates: StoryObj = { render: () => <TableStates /> }
export const StatusTones: StoryObj = { render: () => (
  <main className="showcase">
    <div><StatusBadge tone="neutral">Unknown</StatusBadge></div>
    <div><StatusBadge tone="success">Resolved</StatusBadge></div>
    <div><StatusBadge tone="warning">Investigating</StatusBadge></div>
    <div><StatusBadge tone="danger">Failed</StatusBadge></div>
    <div><StatusBadge tone="info">Acknowledged</StatusBadge></div>
    <div><Button disabled>Unavailable action</Button></div>
  </main>
) }
