import type { Meta, StoryObj } from '@storybook/react-vite'
import { useEffect, useMemo, useState, type ComponentProps } from 'react'
import {
  Button, Checkbox, DataTable, Drawer, DropdownMenu, DropdownMenuItem, IconButton,
  Kbd, Popover, SegmentedControl, SplitButton, Switch, Tabs, ThemeControls, TimeRangePicker, Timeline, Tooltip, useHotkeys,
  type TimeRangeValue,
} from '@sintezza/platform-ui-react'
import { customThemeSwatches, serializeTheme, type ThemeContrast, type ThemeMode } from '@sintezza/platform-ui-core'
import { ArrowDown, ArrowUp, Ellipsis } from '@sintezza/platform-ui-react/icons'
import { createI18n } from '@sintezza/platform-ui-react/i18n'
import './showcase.css'

const { Provider } = createI18n({}, { storageKey: 'controls-demo-language', defaultLanguage: 'en' })
const alerts = [
  { id: 'evt-01', name: 'Queue latency', group: 'Queue', detail: 'The sample monitor reports high latency.' },
  { id: 'evt-02', name: 'Queue throughput', group: 'Queue', detail: 'The sample monitor reports low throughput.' },
  { id: 'evt-03', name: 'Worker unavailable', group: 'Worker', detail: 'The sample health check timed out.' },
]
type Entry = (typeof alerts)[number]
const columns: ComponentProps<typeof DataTable<Entry>>['columns'] = [
  { accessorKey: 'name', header: 'Event' },
  { accessorKey: 'group', header: 'Source' },
]
const densityOptions = [{ value: 'compact', label: 'Compact' }, { value: 'comfortable', label: 'Comfortable' }]
const getRowId = (row: Entry) => row.id

function Controls() {
  const [density, setDensity] = useState('compact')
  const [grouped, setGrouped] = useState(true)
  const [selected, setSelected] = useState<Entry>()
  const [open, setOpen] = useState(false)
  const [live, setLive] = useState(false)
  const [range, setRange] = useState<TimeRangeValue>({ kind: 'preset', preset: '1h' })
  const [action, setAction] = useState('')
  const keys = useMemo(() => ({ r: () => setAction('Refresh requested') }), [])
  useHotkeys(keys, { enabled: !open })

  const selectedIndex = selected ? alerts.indexOf(selected) : -1
  const queue = (
    <DataTable
      label="Current events"
      rows={alerts}
      columns={columns}
      getRowId={getRowId}
      grouping={grouped ? ['group'] : undefined}
      density={density === 'comfortable' ? 'comfortable' : 'compact'}
      selectedRowId={selected?.id}
      defaultSorting={[{ id: 'name', desc: false }]}
      onRowClick={(row) => { setSelected(row); setOpen(true) }}
    />
  )

  return (
    <main className="showcase">
      <header className="showcase-header">
        <h1>Queue controls</h1>
        <ThemeControls paletteStorageKey="controls-demo-palette" themeStorageKey="controls-demo-mode" />
      </header>
      <div className="showcase-controls">
        <SegmentedControl label="Table density" items={densityOptions} value={density} onValueChange={setDensity} />
        <Checkbox label="Group by source" checked={grouped} onCheckedChange={(checked) => setGrouped(checked === true)} />
        <Switch label="Live updates" checked={live} onCheckedChange={setLive} />
        <TimeRangePicker value={range} onChange={setRange} />
      </div>
      <Tabs
        label="Queue views"
        items={[
          { value: 'events', label: 'Events', content: queue },
          { value: 'notes', label: 'Notes', content: <p>These are sample events from a test queue.</p> },
        ]}
      />
      <div className="showcase-controls">
        <SplitButton
          onClick={() => setAction('CSV export selected')}
          menuLabel="Other export formats"
          menu={<DropdownMenuItem onSelect={() => setAction('JSON export selected')}>Export JSON</DropdownMenuItem>}
        >
          Export CSV
        </SplitButton>
        <DropdownMenu
          trigger={<IconButton label="Queue actions" icon={<Ellipsis aria-hidden="true" />} />}
        >
          <DropdownMenuItem onSelect={() => setAction('Refresh requested')}>Refresh queue</DropdownMenuItem>
        </DropdownMenu>
        <span><Kbd>R</Kbd> Refresh</span>
      </div>
      <span role="status">{action || (live ? 'Live updates on' : 'Live updates off')}</span>
      <Drawer
        open={open}
        title={selected?.name ?? 'Event'}
        onClose={() => setOpen(false)}
        headerActions={<>
          <IconButton
            label="Previous event"
            disabled={selectedIndex <= 0}
            icon={<ArrowUp aria-hidden="true" />}
            onClick={() => setSelected(alerts[selectedIndex - 1])}
          />
          <IconButton
            label="Next event"
            disabled={selectedIndex >= alerts.length - 1}
            icon={<ArrowDown aria-hidden="true" />}
            onClick={() => setSelected(alerts[selectedIndex + 1])}
          />
        </>}
      >
        <Timeline label="Event history" entries={[{
          id: 'received',
          title: 'Event received',
          time: { dateTime: '2026-01-15T10:20:00Z', label: '10:20 UTC' },
          details: selected?.detail,
          status: { tone: 'warning', label: 'Unconfirmed' },
        }, {
          id: 'queued',
          title: 'Added to queue',
          time: { dateTime: '2026-01-15T10:22:00Z', label: '10:22 UTC' },
          status: { tone: 'info', label: 'Queued' },
        }]} />
        <Popover trigger={<Button variant="outline">Event source</Button>} label="Event source">
          {selected?.group}
        </Popover>
      </Drawer>
    </main>
  )
}

const virtualRows: Entry[] = Array.from({ length: 100 }, (_, index) => ({
  id: String(index),
  name: `Event ${index + 1}`,
  group: 'Sample monitor',
  detail: '',
}))

export default { title: 'Operations/Queue controls' } satisfies Meta
export const Interactive: StoryObj = { render: () => <Provider><Controls /></Provider> }
export const VirtualTable: StoryObj = { render: () => (
  <Provider>
    <main className="showcase">
      <DataTable label="Virtual queue" rows={virtualRows} columns={columns} getRowId={getRowId}
        virtual={{ height: 320, rowHeight: 36 }} />
    </main>
  </Provider>
) }


const themeEditorKeys = {
  paletteStorageKey: 'theme-editor-demo-palette',
  themeStorageKey: 'theme-editor-demo-mode',
  customThemeStorageKey: 'theme-editor-demo-custom',
  recentCustomThemesStorageKey: 'theme-editor-demo-recent',
}

function ThemeEditorExample({ mode, contrast }: { mode: ThemeMode; contrast: ThemeContrast }) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const { paletteStorageKey, themeStorageKey, customThemeStorageKey, recentCustomThemesStorageKey } = themeEditorKeys
    if (localStorage.getItem(recentCustomThemesStorageKey) === null) {
      const themes = customThemeSwatches.slice(0, 3)
        .map((accent, index) => serializeTheme({ accent, tintSurfaces: index === 1 }))
      localStorage.setItem(recentCustomThemesStorageKey, themes.join(','))
      localStorage.setItem(customThemeStorageKey, themes[0])
      localStorage.setItem(paletteStorageKey, 'custom')
    }
    localStorage.setItem(themeStorageKey, mode)
    localStorage.setItem(`${themeStorageKey}-contrast`, contrast)
    setReady(true)
  }, [mode, contrast])
  return (
    <main className="showcase">
      <header className="showcase-header">
        <h1>Appearance settings</h1>
        {ready && <ThemeControls {...themeEditorKeys} />}
      </header>
    </main>
  )
}

export const CustomTheme: StoryObj = {
  render: (_, { globals }) => (
    <Provider>
      <ThemeEditorExample key={`${globals.mode}-${globals.contrast}`} mode={globals.mode} contrast={globals.contrast} />
    </Provider>
  ),
}

function OverlayPortalsExample() {
  const [selected, setSelected] = useState(false)
  return (
    <main aria-label="Overlay examples" style={{ margin: '80px 0 0 48px', width: 240, height: 92, overflow: 'hidden' }}>
      <div className="flex h-11 items-center">
        <Tooltip content="UTC" delay={0}>
          {description => <Button {...description}>Timestamp</Button>}
        </Tooltip>
      </div>
      <div className="flex h-11 items-center">
        <DropdownMenu trigger={<Button>Open options</Button>}>
          <DropdownMenuItem onSelect={() => setSelected(true)}>Alternate</DropdownMenuItem>
        </DropdownMenu>
      </div>
      <output className="sr-only">{selected ? 'Alternate selected' : ''}</output>
    </main>
  )
}

export const OverlayPortals: StoryObj = { render: () => <OverlayPortalsExample /> }
