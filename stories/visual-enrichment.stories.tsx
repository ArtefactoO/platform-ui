import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState, type ComponentProps } from 'react'
import {
  Button, Card, CodeBlock, CopyButton, ExpandableError, Combobox, CommandPalette, DataTable, DetailDisclosure, Dialog, DiffBlock, Drawer,
  EmptyState, Input, Kbd, OperationProgressBanner, PageSurfaceHeader, ProgressBar, RadioOptionCard, RelativeTime,
  MultiCombobox, SaveBar, SaveBarGroup, SegmentedMeter, Select, Skeleton, Sparkline, StatTile, StatusBadge, StatusStrip, ThemeControls,
  ToastProvider, useToast, type DiffLine,
} from '@sintezza/platform-ui-react'
import { createI18n } from '@sintezza/platform-ui-react/i18n'
import { Activity, FileDiff, ListChecks, Server } from '@sintezza/platform-ui-react/icons'
import './showcase.css'

const config = 'replicas: 3\nstrategy: rolling\nhealth:\n  path: "/ready"\n  timeout: 5 # seconds'
const diff = '--- a/workloads.yml\n+++ b/workloads.yml\n@@ -1,3 +1,3 @@\n-replicas: 2\n+replicas: 3\n strategy: rolling\n health:'
const services = [
  { id: 'api', name: 'Public API', zone: 'eu-central-1 / primary', replicas: 3, latency: 42, result: 'Ready' },
  { id: 'worker', name: 'Queue worker', zone: 'eu-central-1 / jobs', replicas: 6, latency: 67, result: 'Scaling' },
  { id: 'scheduler', name: 'Scheduler', zone: 'eu-west-1 / fallback', replicas: 2, latency: 31, result: 'Ready' },
]
const columns: ComponentProps<typeof DataTable<(typeof services)[number]>>['columns'] = [
  { accessorKey: 'name', header: 'Workload' },
  { accessorKey: 'zone', header: 'Availability zone' },
  { accessorKey: 'replicas', header: 'Replicas' },
  { accessorKey: 'latency', header: 'p95 latency (ms)' },
  { accessorKey: 'result', header: 'Status' },
]
const history = Array.from({ length: 20 }, (_, interval) => ({
  id: String(interval),
  tone: interval === 12 ? 'warning' as const : 'success' as const,
  label: '09:' + String(interval * 3).padStart(2, '0') + ' UTC',
  detail: interval === 12 ? 'Elevated queue latency' : 'Health check passed',
}))

function Metrics() {
  const [sample, setSample] = useState(false)
  const latency = sample ? 54 : 42
  return (
    <>
      <div className="showcase-metrics">
        <StatTile label="API latency · p95" value={latency} animated tone="accent" icon={<Activity />}
          delta={{ value: sample ? '+12 ms' : '−6 ms', direction: sample ? 'up' : 'down', tone: sample ? 'warn' : 'ok' }}
          sparkline={<Sparkline label="API latency trend" data={[54, 51, 65, 50, 49, 45, 50, latency]} interactive
            formatValue={value => value + ' ms'} />}
          detail="Last 30 minutes"
          spotlight />
        <StatTile label="Ready replicas" value={11} tone="ok" icon={<Server />} detail="Across three workloads" />
      </div>
      <Card title="Health checks" icon={<ListChecks />} spotlight action={
        <Button size="sm" variant="outline" onClick={() => setSample(!sample)}>Refresh sample</Button>
      }>
        <StatusStrip label="Health checks from 09:00 to 09:57 UTC" segments={history} />
        <p className="visual-caption">09:00–09:57 UTC · One elevated latency check at 09:36</p>
        <SegmentedMeter label="Sample capacity" showLegend segments={[
          { id: 'used', value: 11, tone: 'success', label: 'Ready' },
          { id: 'pending', value: 2, tone: 'warning', label: 'Pending' },
          { id: 'spare', value: 3, tone: 'neutral', label: 'Spare' },
        ]} />
      </Card>
    </>
  )
}

function ConfigurationPanel() {
  return (
    <div className="visual-split">
      <CodeBlock code={config} title="workloads.yml" language="yaml" lineNumbers maxHeight={220} />
      <DiffBlock diff={diff} title="Proposed change" maxHeight={220} />
    </div>
  )
}

function Dashboard() {
  const [dialog, setDialog] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [running, setRunning] = useState(true)
  return (
    <main className="showcase visual-showcase">
      <PageSurfaceHeader title="Workload overview" icon={<Activity size={18} aria-hidden="true" />}
        description="Demonstration data for the primary and fallback zones."
        actions={<CommandPalette label="Search commands" commands={[
          { id: 'review', label: 'Review configuration', description: 'Inspect the proposed replica count', group: 'Workloads',
            icon: <FileDiff />, shortcut: '↵', onSelect: () => setDialog(true) },
          { id: 'complete', label: 'Mark rollout complete', description: 'Update the sample operation', group: 'Workloads',
            icon: <ListChecks />, disabled: !running, onSelect: () => setRunning(false) },
        ]} />} />
      <Metrics />
      <OperationProgressBanner status={running ? 'running' : 'success'} label="Scale queue workers"
        onOpenDetails={() => setDialog(true)}
        details={<StatusBadge status={running ? 'running' : 'ready'} pulse tone={running ? 'info' : 'success'}>
          {running ? 'Reconciling replicas' : 'Desired capacity reached'}
        </StatusBadge>} />
      <Card title="Inventory" icon={<Server />} padded={false} className="overflow-hidden" action={
        <Button size="sm" variant="outline" aria-pressed={refreshing} onClick={() => setRefreshing(!refreshing)}>Refreshing</Button>
      }>
        <DataTable label="Workloads" rows={services} busy={refreshing} getRowId={({ id }) => id} columns={columns} sticky embedded />
      </Card>
      <DetailDisclosure label="Configuration change" icon={<FileDiff size={14} />} summary="Configuration change" defaultExpanded>
        <ConfigurationPanel />
      </DetailDisclosure>
      <Dialog title="Review configuration" open={dialog} onClose={() => setDialog(false)} size="wide">
        <ConfigurationPanel />
      </Dialog>
    </main>
  )
}

function FeedbackPanel() {
  const [selected, setSelected] = useState('auto')
  const [saved, setSaved] = useState('auto')
  const toast = useToast()
  const pending = selected !== saved
  return (
    <main className="showcase visual-showcase">
      <PageSurfaceHeader title="Rollout controls" icon={<ListChecks size={18} aria-hidden="true" />}
        actions={<ThemeControls paletteStorageKey="visual-sample-palette" themeStorageKey="visual-sample-theme" />} />
      <div role="group" aria-label="Rollout approval" className="visual-split">
        <RadioOptionCard name="approval" label="Automatic" hint="Apply when health checks pass."
          checked={selected === 'auto'} onSelect={() => setSelected('auto')} />
        <RadioOptionCard name="approval" label="Manual" hint="Wait until an operator approves."
          checked={selected === 'manual'} onSelect={() => setSelected('manual')} />
      </div>
      <Card title="Copying sample files" action={<Kbd aria-label="Escape">Esc</Kbd>}>
        <ProgressBar value={67} label="Archive transfer" showValue />
      </Card>
      <Card title="Loading inventory">
        <Skeleton className="h-4 w-48" />
      </Card>
      <EmptyState title="No open incidents" description="Incidents appear here after a failed health check." />
      <Button variant="outline" onClick={() => toast.show({ title: 'Health checks passed', description: 'Sample notification', duration: null })}>
        Show sample notification
      </Button>
      <SaveBar open={pending} message="Rollout preference has changed" onDiscard={() => setSelected(saved)}
        onSave={() => {
          setSaved(selected)
          toast.show({ title: 'Preference saved', tone: 'success' })
        }} />
    </main>
  )
}

const initialSettings = {
  'Replica count': '2',
  'Deployment strategy': 'Rolling',
  'Health path': '/ready',
  'Health timeout': '5',
  'Readiness delay': '10',
  'Shutdown grace period': '30',
  'Minimum capacity': '2',
  'Maximum capacity': '8',
  'CPU request': '200m',
  'Memory request': '256Mi',
  'CPU limit': '1000m',
  'Memory limit': '512Mi',
  'Region': 'eu-central-1',
  'Health retries': '3',
}

function ModalSaveBarExample({
  surface, closeOnOverlayClick, modal = true,
}: {
  surface: 'Dialog' | 'Drawer'
  closeOnOverlayClick: boolean
  modal?: boolean
}) {
  const Modal = surface === 'Dialog' ? Dialog : Drawer
  const [open, setOpen] = useState(false)
  const [saved, setSaved] = useState(initialSettings)
  const [draft, setDraft] = useState({ ...initialSettings, 'Replica count': '3' })
  const [result, setResult] = useState('')
  const fields = Object.keys(initialSettings) as (keyof typeof initialSettings)[]
  const changes = fields.filter(field => draft[field] !== saved[field])
  const lines = changes.flatMap<DiffLine>(field => [
    { type: 'remove', content: `${field}: ${saved[field]}` },
    { type: 'add', content: `${field}: ${draft[field]}` },
  ])

  return (
    <main className="showcase visual-showcase">
      <PageSurfaceHeader title="Workload settings" ambient={false} icon={<Server aria-hidden="true" />}
        description="Review a pending replica change in the configuration editor." />
      <div className="showcase-controls">
        <Button onClick={() => setOpen(true)}>Open {surface}</Button>
      </div>
      <label className="grid gap-1 text-sm">
        Inventory filter
        <Input placeholder="Filter workloads" />
      </label>
      <Modal title="Edit workload" description="Review the changes before applying the configuration."
        open={open} onClose={() => setOpen(false)} closeOnOverlayClick={closeOnOverlayClick} modal={modal}>
        <form className="grid gap-4" onSubmit={event => event.preventDefault()}>
          {fields.map(label => (
            <label key={label} className="grid gap-1 text-sm">
              {label}
              <Input value={draft[label]} onChange={event => {
                const value = event.currentTarget.value
                setDraft(current => ({ ...current, [label]: value }))
                setResult('')
              }} />
            </label>
          ))}
          {result && <p role="status">{result}</p>}
          <SaveBar open={changes.length > 0} hotkey message="Review changes" counts={{ change: changes.length }}
            diff={<DiffBlock lines={lines} title="Workload settings" />}
            onSave={() => { setSaved(draft); setResult('Configuration saved') }}
            onDiscard={() => { setDraft(saved); setResult('Draft discarded') }} />
        </form>
      </Modal>
    </main>
  )
}

const removalDiff = '--- a/workloads.yml\n+++ b/workloads.yml\n@@ -1,2 +1 @@\n workloads:\n-  nightly-reports'

function DangerSaveBarExample() {
  const [result, setResult] = useState('')
  return (
    <main className="showcase visual-showcase">
      <PageSurfaceHeader title="Workload removal" ambient={false} icon={<Server aria-hidden="true" />}
        description="Review the planned removal of the archived nightly reports workload." />
      {result && <div>
        <p role="status" className="mb-3">{result}</p>
        <Button variant="outline" onClick={() => setResult('')}>Restore sample draft</Button>
      </div>}
      <SaveBar open={!result} tone="danger" hotkey message="Review removal" saveLabel="Remove" counts={{ remove: 1 }}
        diff={<DiffBlock diff={removalDiff} title="workloads.yml" />}
        onSave={() => setResult('Workload removed')} onDiscard={() => setResult('Removal discarded')} />
    </main>
  )
}

const { Provider } = createI18n({}, { storageKey: 'visual-sample-language', defaultLanguage: 'en' })

export default {
  title: 'Visual Enrichment',
  parameters: { layout: 'fullscreen' },
  decorators: [(Story) => <Provider><Story /></Provider>],
} satisfies Meta
type Story = StoryObj

export const OperatorDashboard: Story = { render: () => <Dashboard /> }
export const Microvisualizations: Story = {
  render: () => <main className="showcase visual-showcase"><h1>Workload metrics</h1><Metrics /></main>,
}
function InteractiveMeterDemo({ total }: { total: number }) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  return (
    <main className="showcase visual-showcase">
      <Card title="Sample capacity">
        <SegmentedMeter label="Sample capacity" selectedId={selectedId} onSelect={setSelectedId} segments={[
          { id: 'ready', value: total - 2, tone: 'success', label: 'Ready' },
          { id: 'pending', value: 1, tone: 'warning', label: 'Pending', animated: true },
          { id: 'spare', value: 1, tone: 'neutral', label: 'Spare' },
          { id: 'unavailable', value: 0, tone: 'danger', label: 'Unavailable' },
        ]} />
      </Card>
    </main>
  )
}

export const InteractiveMeter: StoryObj<{ total: number }> = {
  args: { total: 60 },
  argTypes: { total: { options: [60, 1000], control: 'select' } },
  render: ({ total }) => <InteractiveMeterDemo total={total} />,
}

export const Configuration: Story = {
  render: () => <main className="showcase visual-showcase"><h1>Configuration preview</h1><ConfigurationPanel /></main>,
}
export const Feedback: Story = {
  render: () => <ToastProvider><FeedbackPanel /></ToastProvider>,
}

export const SaveBarInDialog: StoryObj<{ closeOnOverlayClick: boolean }> = {
  args: { closeOnOverlayClick: true },
  render: args => <ModalSaveBarExample surface="Dialog" {...args} />,
}

export const SaveBarInDrawer: StoryObj<{ closeOnOverlayClick: boolean; modal: boolean }> = {
  args: { closeOnOverlayClick: true, modal: true },
  render: args => <ModalSaveBarExample surface="Drawer" {...args} />,
}

function ModalChoicesExample() {
  const [open, setOpen] = useState(false)
  const [saved, setSaved] = useState({ primary: 'daily', fallback: 'weekly', schedules: new Set<string>() as ReadonlySet<string> })
  const [draft, setDraft] = useState(saved)
  const options = [{ value: 'daily', label: 'Daily' }, { value: 'weekly', label: 'Weekly' }]

  return (
    <main className="showcase">
      <Button onClick={() => setOpen(true)}>Edit schedule</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Schedule" description="Choose when reports run.">
        <div className="grid gap-3">
          <Select aria-label="Primary schedule" options={options} value={draft.primary}
            onValueChange={primary => setDraft({ ...draft, primary })} />
          <Combobox label="Fallback schedule" options={options} value={draft.fallback}
            onValueChange={fallback => setDraft({ ...draft, fallback })} />
          <MultiCombobox label="Additional schedules" options={options} selected={draft.schedules}
            onChange={schedules => setDraft({ ...draft, schedules })} />
        </div>
        <SaveBarGroup>
          <SaveBar open={draft.primary !== saved.primary || draft.fallback !== saved.fallback || draft.schedules !== saved.schedules}
            onSave={() => setSaved(draft)} onDiscard={() => setDraft(saved)} />
        </SaveBarGroup>
      </Dialog>
    </main>
  )
}

export const ModalChoices: Story = { render: () => <ModalChoicesExample /> }

export const DangerSaveBar: Story = { render: () => <DangerSaveBarExample /> }

export const CompactDetails = {
  render: () => (
    <main className="showcase space-y-4">
      <StatTile label="Ready replicas" value={11} tone="ok" icon={<Server />} interactive />
      <StatTile label="API latency" value={42} unit="ms" icon={<Activity />} layout="inline" iconPosition="start"
        delta={{ value: '−6 ms', direction: 'down', tone: 'ok' }}
        sparkline={<Sparkline data={[54, 51, 65, 50, 42]} />} note="Last 30 minutes" />
      <StatTile label="Queue latency" value={31} unit="ms" icon={<Activity />} layout="inline" iconPosition="end" />
      <CopyButton value="report-42" variant="outline">Copy report ID</CopyButton>
      <ExpandableError text="Report is unavailable." />
      <ExpandableError text={'Report generation failed.\nRetry after the maintenance window.'} />
      <RelativeTime value={Date.now() - 3 * 60_000} style="long" />
      <SegmentedMeter label="Sample capacity" onSelect={() => {}} segments={[
        { id: 'ready', label: 'Ready', tone: 'success', value: 0 },
        { id: 'pending', label: 'Pending', tone: 'warning', value: 0 },
      ]} />
    </main>
  ),
} satisfies Story

export const NarrowMetrics: Story = {
  render: () => (
    <main className="showcase space-y-3">
      {[
        'Среднее время обработки входящих запросов за последние сутки',
        'RequestProcessingDurationForTheLastTwentyFourHours',
      ].flatMap(label => ([undefined, 'start', 'end'] as const).map(iconPosition => (
        <div key={label + iconPosition} style={{ width: 260 }}>
          <StatTile label={label} value={42} unit="ms" layout="inline" interactive
            icon={iconPosition && <Activity />} iconPosition={iconPosition} />
        </div>
      )))}
    </main>
  ),
}
