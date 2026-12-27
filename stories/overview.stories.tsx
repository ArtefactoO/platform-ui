import type { Meta, StoryObj } from '@storybook/react-vite'
import type { ComponentProps } from 'react'
import { Card, DataTable, StatTile, StatusBadge } from '@artefactoo/platform-ui-react'
import { Server, ShieldCheck, TriangleAlert } from '@artefactoo/platform-ui-react/icons'
import './showcase.css'

const inventory = [
  { id: 'public-api', name: 'Public API', days: 48 },
  { id: 'job-worker', name: 'Job worker', days: 5 },
  { id: 'file-gateway', name: 'File gateway', days: 31 },
]
type Service = (typeof inventory)[number]
const expiresSoon = (service: Service) => service.days <= 7
const columns: ComponentProps<typeof DataTable<Service>>['columns'] = [
  { accessorKey: 'name', header: 'Service' },
  { accessorKey: 'days', header: 'Days left' },
  {
    id: 'status',
    header: 'Status',
    cell: ({ row }) => {
      const expiring = expiresSoon(row.original)
      return <StatusBadge tone={expiring ? 'warning' : 'success'} className="whitespace-nowrap">
        {expiring ? 'Expiring soon' : 'Valid'}
      </StatusBadge>
    },
  },
]

function ServiceOverview() {
  const expiring = inventory.filter(expiresSoon).length
  return (
    <main className="showcase">
      <header className="showcase-header">
        <div>
          <h1>Certificate overview</h1>
          <p>Sample service inventory for the certificate table.</p>
        </div>
      </header>
      <div className="showcase-metrics">
        <StatTile label="Services" value={inventory.length} icon={<Server />} detail="With a recorded certificate" />
        <StatTile label="Valid" value={inventory.length - expiring} tone="ok" icon={<ShieldCheck />} detail="More than 7 days remaining" />
        <StatTile label="Expiring soon" value={expiring} tone="warn" icon={<TriangleAlert />} detail="Within the next 7 days" />
      </div>
      <Card className="showcase-certificate-table overflow-hidden">
        <DataTable
          label="Certificates by service"
          rows={inventory}
          getRowId={({ id }) => id}
          columns={columns}
          defaultSorting={[{ id: 'days', desc: false }]}
          embedded
        />
      </Card>
    </main>
  )
}

export default { title: 'Operations/Certificate overview', component: ServiceOverview } satisfies Meta<typeof ServiceOverview>
export const Default: StoryObj<typeof ServiceOverview> = {}
