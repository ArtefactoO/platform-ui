import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState, type ComponentProps } from 'react'
import { ActionList, AppShell, Card, DataTable, KeyValueGrid, SidebarNav, StatTile, StatusBadge } from '@artefactoo/platform-ui-react'
import { Activity, Boxes, LayoutDashboard, Server, ShieldCheck, TriangleAlert } from '@artefactoo/platform-ui-react/icons'
import { createI18n } from '@artefactoo/platform-ui-react/i18n'
import './showcase.css'

const { Provider } = createI18n({}, { storageKey: 'dashboard-example-language', defaultLanguage: 'en' })
const services = [
  { id: 'svc-01', name: 'Public API', health: 'Ready' },
  { id: 'svc-02', name: 'File gateway', health: 'Ready' },
  { id: 'svc-03', name: 'Job worker', health: 'Investigating' },
]
type Service = (typeof services)[number]
const columns: ComponentProps<typeof DataTable<Service>>['columns'] = [
  { accessorKey: 'name', header: 'Service' },
  { accessorKey: 'health', header: 'State', cell: ({ row }) => (
    <StatusBadge tone={row.original.health === 'Ready' ? 'success' : 'warning'}>{row.original.health}</StatusBadge>
  ) },
]

function Dashboard() {
  const [page, setPage] = useState<'overview' | 'inventory'>('overview')
  const [selected, setSelected] = useState<Service>(services[0])
  const ready = services.filter((service) => service.health === 'Ready').length
  return (
    <AppShell topbar={<strong>Service workspace</strong>} sidebar={<SidebarNav
      activeId={page}
      items={[
        { id: 'overview', label: 'Overview', href: '#overview', icon: <LayoutDashboard />,
          onClick: (event) => { event.preventDefault(); setPage('overview') } },
        { id: 'inventory', label: 'Inventory', href: '#inventory', icon: <Boxes />,
          onClick: (event) => { event.preventDefault(); setPage('inventory') } },
      ]}
    />}>
      {page === 'overview' ? <div id="overview" className="template-dashboard">
        <header className="showcase-header">
          <div><h1>Service overview</h1><p>Sample inventory and operational status.</p></div>
        </header>
        <div className="showcase-metrics">
          <StatTile label="Services" value={services.length} icon={<Server />} detail="Tracked in the inventory" />
          <StatTile label="Ready" value={ready} icon={<ShieldCheck />} tone="ok" detail="Last check succeeded" />
          <StatTile label="Investigating" value={services.length - ready} icon={<TriangleAlert />} tone="warn" detail="Follow-up required" />
        </div>
        <Card title="Operations" icon={<Activity />} padded={false} className="overflow-hidden">
          <ActionList items={[
            { id: 'inventory', title: 'Inspect inventory', description: 'View status and identifiers by service.',
              icon: <Boxes />, onClick: () => setPage('inventory') },
            { id: 'attention', title: 'Inspect the job worker', description: 'Open the service that requires follow-up.',
              icon: <TriangleAlert />, tone: 'warn', onClick: () => { setSelected(services[2]); setPage('inventory') } },
          ]} />
        </Card>
      </div> : <div id="inventory" className="template-dashboard">
        <header className="showcase-header"><h1>Service inventory</h1></header>
        <Card title="Services" icon={<Server />} padded={false} className="overflow-hidden">
          <DataTable label="Inventory" columns={columns} rows={services} getRowId={({ id }) => id}
            onRowClick={setSelected} selectedRowId={selected.id} embedded />
        </Card>
        <Card title={selected.name}>
          <KeyValueGrid items={[
            { id: 'id', label: 'Identifier', value: selected.id, mono: true, copyValue: selected.id },
            { id: 'state', label: 'Status', value: selected.health },
          ]} />
        </Card>
      </div>}
    </AppShell>
  )
}

export default { title: 'Templates/Service overview', component: Dashboard } satisfies Meta<typeof Dashboard>
export const Default: StoryObj<typeof Dashboard> = { render: () => <Provider><Dashboard /></Provider> }
