import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState, type ComponentProps, type FormEvent } from 'react'
import {
  Button, Card, DataTable, Dialog, Drawer, Field, FileInput, FilterBar, Input,
  KeyValueGrid, SearchInput, Select, StatusBadge, Tabs, ThemeControls,
} from '@artefactoo/platform-ui-react'
import { Activity } from '@artefactoo/platform-ui-react/icons'
import { createI18n } from '@artefactoo/platform-ui-react/i18n'
import './showcase.css'

type Event = { id: string; title: string; source: string; state: 'Open' | 'Resolved'; details?: string }
const eventRows: Event[] = [
  { id: 'evt-01', title: 'Queue latency', source: 'Queue monitor', state: 'Open' },
  { id: 'evt-02', title: 'Worker unavailable', source: 'Health check', state: 'Open' },
  { id: 'evt-03', title: 'Configuration applied', source: 'Release monitor', state: 'Resolved' },
]
const columns: ComponentProps<typeof DataTable<Event>>['columns'] = [
  { accessorKey: 'title', header: 'Event' },
  { accessorKey: 'source', header: 'Source' },
  {
    accessorKey: 'state', header: 'Status',
    cell: ({ row }) => <StatusBadge tone={row.original.state === 'Open' ? 'warning' : 'success'}>
      {row.original.state}
    </StatusBadge>,
  },
]
const { Provider } = createI18n({}, { storageKey: 'console-example-language', defaultLanguage: 'en' })

function Console() {
  const [rows, setRows] = useState(eventRows)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Event>()
  const [drawer, setDrawer] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [importError, setImportError] = useState('')
  const [importing, setImporting] = useState(false)

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (importing) return
    const data = new FormData(event.currentTarget)
    const title = String(data.get('title') ?? '').trim()
    const source = data.get('source')
    const file = data.get('record')
    if (!title || typeof source !== 'string' || !(file instanceof File) || !file.name) return
    setImporting(true)
    try {
      if (file.size > 1_000_000) throw new RangeError('File exceeds the example limit')
      const { details } = JSON.parse(await file.text())
      if (typeof details !== 'string' || !details.trim()) throw new TypeError('Details must be text')
      setRows((current) => [...current, {
        id: `event-${current.length + 1}`, title, source, state: 'Open', details,
      }])
      setImportOpen(false)
    } catch {
      setImportError('Choose a JSON file under 1 MB with a details string.')
    } finally {
      setImporting(false)
    }
  }

  return (
    <main className="showcase">
      <header className="showcase-header">
        <div>
          <h1>Operations console</h1>
          <p>Review and import sample event records.</p>
        </div>
        <ThemeControls paletteStorageKey="console-example-palette" themeStorageKey="console-example-mode" />
      </header>
      <FilterBar label="Event filters" onReset={query ? () => setQuery('') : undefined}>
        <SearchInput ariaLabel="Search events" value={query} onChange={setQuery} />
      </FilterBar>
      <Tabs label="Event states" items={(['Open', 'Resolved'] as const).map((state) => ({
        value: state, label: state,
        content: <div className="template-tab-body"><Card
          title={`${state} events`}
          icon={<Activity />}
          action={state === 'Open' ? <Button onClick={() => { setImportError(''); setImportOpen(true) }}>Import record</Button> : undefined}
          padded={false}
          className="overflow-hidden"
        >
          <DataTable
            label={`${state} events`}
            rows={rows.filter((row) => row.state === state && row.title.toLowerCase().includes(query.trim().toLowerCase()))}
            columns={columns}
            getRowId={({ id }) => id}
            selectedRowId={selected?.id}
            onRowClick={(row) => { setSelected(row); setDrawer(true) }}
            embedded
          />
        </Card></div>,
      }))} />
      <Drawer open={drawer} onClose={() => setDrawer(false)} title={selected?.title ?? 'Event details'}>
        {selected && <KeyValueGrid items={[
          { id: 'id', label: 'Identifier', value: selected.id, mono: true, copyValue: selected.id },
          { id: 'source', label: 'Source', value: selected.source },
          { id: 'state', label: 'State', value: selected.state },
          ...(selected.details ? [{ id: 'details', label: 'Details', value: selected.details }] : []),
        ]} />}
      </Drawer>
      <Dialog open={importOpen} onClose={() => setImportOpen(false)} title="Import record">
        <form className="template-form" onSubmit={save}>
          <Field label="Event name" required><Input name="title" /></Field>
          <Field label="Source" required><Select name="source" options={[
            { value: 'Queue monitor', label: 'Queue monitor' },
            { value: 'Health check', label: 'Health check' },
          ]} /></Field>
          <Field label="Record file" hint="Attach a JSON file with a details string." error={importError || undefined} required>
            <FileInput name="record" accept=".json,application/json" onChange={() => setImportError('')} />
          </Field>
          <div className="template-form-actions"><Button type="submit" disabled={importing}>Add event</Button></div>
        </form>
      </Dialog>
    </main>
  )
}

export default { title: 'Templates/Operations console', component: Console } satisfies Meta<typeof Console>
export const Default: StoryObj<typeof Console> = { render: () => <Provider><Console /></Provider> }
