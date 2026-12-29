import React, { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  AccountMenu, Button, Checkbox, CopyButton, DataTable, DateTimeInput, IconButton, Input,
  OnboardingProvider, SearchInput, SegmentedControl, SegmentedMeter, Select, Tabs, TagInput, Textarea, TimezoneProvider,
  useTabBadge, useTimezone, type ColumnDef, type OnboardingItem,
} from '@sintezza/platform-ui-react'
import { createI18n } from '@sintezza/platform-ui-react/i18n'
import { X } from '@sintezza/platform-ui-react/icons'
import { initTheme } from '@sintezza/platform-ui-react/theme'
import '@sintezza/platform-ui-react/styles.css'
import './fixture.css'
import { FinalFixture } from './final-fixture'
import { ReviewFixture } from './review-fixture'

const cookieDomain = 'platform.test'
const themeOptions = { themeStorageKey: 'fixture-theme', paletteStorageKey: 'fixture-palette', cookieDomain }
const { Provider: LanguageProvider, useI18n } = createI18n({ heading: { en: 'Operations', ru: 'Операции' } }, {
  storageKey: 'fixture-language', cookieDomain, defaultLanguage: 'ru',
})
const timeZoneKey = 'fixture-zone'
const params = new URLSearchParams(location.search)
if (params.get('mode')) localStorage.setItem(themeOptions.themeStorageKey, params.get('mode')!)
initTheme(themeOptions)
document.documentElement.dataset.react = React.version

const rows = [{ id: 'one', name: 'First task' }, { id: 'two', name: 'Second task' }, { id: 'three', name: 'Third task' }]
const columns: ColumnDef<(typeof rows)[number]>[] = [
  { accessorKey: 'name', header: 'Task', cell: ({ row }) => <span className="long-cell">{row.original.name}</span> },
  { id: 'copy', header: 'Copy', cell: ({ row }) => <CopyButton compact value={row.original.name} /> },
]
const segments = [{ id: 'ready', label: 'Ready', value: 8, tone: 'success' }, { id: 'busy', label: 'Busy', value: 2, tone: 'warning' },
  { id: 'paused', label: 'Paused', value: 0, tone: 'neutral' }] as const
const sections = [{ value: 'ready', label: 'Ready' }, { value: 'busy', label: 'Busy' }]

function Controls() {
  const [checked, setChecked] = useState(false)
  const [section, setSection] = useState('ready')
  const [selected, setSelected] = useState<string | null>(null)
  const [rowId, setRowId] = useState<string | null>(null)
  const [opened, setOpened] = useState('')
  const [count, setCount] = useState(0)
  useTabBadge({ count, tone: 'danger', baseTitle: 'Operations', favicon: { baseSrc: '/mark.svg', throttleMs: 0 } })
  return <>
    <div className="controls">
      <Input aria-label="Task name" data-check="input"/>
      <SearchInput ariaLabel="Search tasks" value="" onChange={() => {}} className="check-search"/>
      <Textarea aria-label="Notes" data-check="textarea"/>
      <Select options={[{ value: 'one', label: 'First' }]} aria-label="Task priority" defaultValue="one" className="check-select"/>
      <Button variant="outline" data-check="button">Apply</Button>
      <IconButton tone="outline" icon={<X aria-hidden="true"/>} label="Dismiss" data-check="icon"/>
      <SegmentedControl label="Task status" items={sections} value={section} onValueChange={setSection} className="check-segments"/>
      <TagInput id="check-tags" aria-label="Labels" value={[]} onChange={() => {}}/>
      <DateTimeInput className="check-date" label="Scheduled for" value="" onChange={() => {}}/>
      <Checkbox checked={checked} onCheckedChange={value => setChecked(value === true)} label="Enable" data-check="checkbox"/>
    </div>
    <SegmentedMeter segments={segments} label="Task distribution" selectedId={selected} onSelect={setSelected} />
    <DataTable label="Task table" rows={rows} columns={columns} getRowId={row => row.id}
      keyboardNavigation selectedRowId={rowId} onRowSelect={row => setRowId(row.id)}
      onRowClick={row => setOpened(row.id)} onClearSelection={() => setRowId(null)} />
    <Tabs label="Task views" items={[{ value: "overview", label: "Overview", content: "Task overview" }]} />
    <output aria-label="Opened row">{opened}</output>
    <div className="count-actions">
      {[0, 7, 120].map(value => <Button key={value} onClick={() => setCount(value)}>{`Set count ${value}`}</Button>)}
    </div>
  </>
}

function TourFixture() {
  const { t } = useI18n()
  const { preference } = useTimezone()
  const [prepared, setPrepared] = useState(false)
  const welcome: OnboardingItem = { id: 'welcome', kind: 'tour', steps: [
    { id: 'first', target: '[data-tour="first"]', title: 'Monitor your tasks', description: 'Review recent work in one place.' },
    { id: 'hidden', target: '[data-tour="hidden"]', title: 'Hidden by permissions', description: 'Unavailable.' },
    { id: 'last', target: '[data-tour="last"]', title: 'Set your preferences', description: 'Update the defaults for your workspace.', placement: 'top',
      beforeShow: () => {
        requestAnimationFrame(() => requestAnimationFrame(() => setPrepared(true)))
      } },
  ] }
  const spotlight: OnboardingItem = {
    id: 'new', kind: 'spotlight',
    steps: [{ id: 'feature', target: '[data-tour="first"]', title: 'Review task history', description: 'Open a task to see its recent changes.' }],
  }
  if (params.has('missing')) welcome.steps = welcome.steps.filter(step => step.id === 'hidden')
  return <OnboardingProvider appId="operations" userId={params.get('user') ?? 'operator'} items={params.has('feature') ? [welcome, spotlight] : [welcome]}
    cookieDomain={cookieDomain} setup={{ themeOptions }}>
    <main>
      <div className="header"><h1>{t('heading')}</h1><AccountMenu user={{ name: 'Operator' }}/></div>
      <p data-tour="first">Current tasks</p>
      <p hidden data-tour="hidden">Restricted settings</p>
      {prepared && <div className="last-target"><p data-tour="last">Preferences</p></div>}
      <output aria-label="Time zone preference">{preference}</output>
    </main>
  </OnboardingProvider>
}

createRoot(document.getElementById('root')!).render(<StrictMode>
  {params.has('final') ? <FinalFixture position={params.get('final') === 'bottom-center' ? 'bottom-center' : 'bottom-right'} /> : params.has('review') ? <ReviewFixture section={params.get('review')!} /> : params.has('tour') ? <LanguageProvider><TimezoneProvider storageKey={timeZoneKey} cookieDomain={cookieDomain}><TourFixture/></TimezoneProvider></LanguageProvider>
    : <main><h1>Operations</h1><Controls/></main>}
</StrictMode>)
