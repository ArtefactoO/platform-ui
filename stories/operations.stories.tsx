import type { Meta, StoryObj } from '@storybook/react-vite'
import { useMemo, useState } from 'react'
import {
  AnimatedNumber, Button, CommandPalette, DataTable, Drawer, FilterBar, SearchInput,
  StatusBadge, Timeline, type DrawerProps, type StatusTone, type TimelineEntry,
} from '@sintezza/platform-ui-react'
import { createI18n } from '@sintezza/platform-ui-react/i18n'
import './showcase.css'

type EventRow = { id: string; name: string; source: string; state: string; tone: StatusTone }
const fixture: EventRow[] = [
  { id: 'evt-01', name: 'Queue latency', source: 'Queue monitor', state: 'Investigating', tone: 'warning' },
  { id: 'evt-02', name: 'Worker unavailable', source: 'Health check', state: 'Open', tone: 'danger' },
  { id: 'evt-03', name: 'Configuration applied', source: 'Release monitor', state: 'Resolved', tone: 'success' },
]
const entries: TimelineEntry[] = [
  {
    id: 'entry-1', title: 'Event detected',
    time: { dateTime: '2026-01-15T10:20:00Z', label: '10:20 UTC' },
    details: 'The sample monitor reports an unavailable worker.',
  },
  {
    id: 'entry-2', title: 'Investigation started',
    time: { dateTime: '2026-01-15T10:24:00Z', label: '10:24 UTC' },
    status: { tone: 'info', label: 'Acknowledged' },
  },
]
const { Provider, LanguageSelect } = createI18n({}, {
  storageKey: 'platform-ui-showcase-language', defaultLanguage: 'en',
})

function Operations({ drawerSize }: { drawerSize?: DrawerProps['size'] }) {
  const [query, setQuery] = useState('')
  const [view, setView] = useState<'all' | 'open'>('all')
  const [selected, setSelected] = useState<EventRow | null>(drawerSize === 'medium' ? fixture[0]! : null)
  const rows = fixture.filter(({ name, source, tone }) =>
    (view === 'all' || tone !== 'success') && `${name} ${source}`.toLowerCase().includes(query.trim().toLowerCase()),
  )
  const reset = () => { setQuery(''); setView('all') }
  const columns = useMemo<React.ComponentProps<typeof DataTable<EventRow>>['columns']>(() => [
    {
      accessorKey: 'name', header: 'Event',
      cell: ({ row }) => <button className="showcase-event" onClick={() => setSelected(row.original)}>{row.original.name}</button>,
    },
    { accessorKey: 'source', header: 'Source' },
    { accessorKey: 'state', header: 'Status', cell: ({ row }) => <StatusBadge tone={row.original.tone}>{row.original.state}</StatusBadge> },
  ], [])

  return (
    <Provider>
      <main className="showcase">
        <header className="showcase-header">
          <div>
            <h1>Event queue</h1>
            <p>Sample events for testing filters, sorting, and keyboard navigation.</p>
          </div>
          <LanguageSelect />
        </header>
        <FilterBar
          label="Event filters"
          result={<><AnimatedNumber value={rows.length} /> {rows.length === 1 ? 'result' : 'results'}</>}
          onReset={query || view !== 'all' ? reset : undefined}
          actions={<CommandPalette commands={[
            { id: 'all', label: 'Show all events', onSelect: reset },
            { id: 'open', label: 'Show open events', onSelect: () => { setQuery(''); setView('open') } },
          ]} />}
        >
          <SearchInput ariaLabel="Search events" value={query} onChange={setQuery} />
          <Button variant="outline" aria-pressed={view === 'open'} onClick={() => setView(view === 'open' ? 'all' : 'open')}>
            Open events
          </Button>
        </FilterBar>
        <DataTable
          label="Events"
          rows={rows}
          getRowId={({ id }) => id}
          empty="No events match these filters."
          columns={columns}
        />
        <Drawer size={drawerSize} open={selected !== null} onClose={() => setSelected(null)} title={selected?.name ?? 'Event'}>
          <Timeline entries={entries} label="Event history" />
        </Drawer>
      </main>
    </Provider>
  )
}

export default { title: 'Operations/Event queue', component: Operations } satisfies Meta<typeof Operations>
export const Default: StoryObj<typeof Operations> = {}
export const MediumDrawer: StoryObj<typeof Operations> = { args: { drawerSize: 'medium' } }
