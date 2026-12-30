import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button, StatTile } from '@sintezza/platform-ui-react'
import { BarChart, ChartCard, Sparkline, TimeSeriesChart, type BarChartItem, type TimeSeriesDef, type TimeSeriesPoint } from '@sintezza/platform-ui-react/charts'
import { TimezoneProvider } from '@sintezza/platform-ui-react/timezone'

const series: readonly TimeSeriesDef[] = [
  { key: 'completed', label: 'Completed', tone: 'positive' },
  { key: 'queued', label: 'Queued', tone: 'warning', variant: 'bar', stackId: 'pending' },
  { key: 'failed', label: 'Failed', tone: 'negative', variant: 'bar', stackId: 'pending' },
]
const points: readonly TimeSeriesPoint[] = [
  { timestamp: '2026-11-01T09:00:00Z', values: { completed: 8, queued: 4, failed: 1 } },
  { timestamp: '2026-11-01T10:00:00Z', values: { completed: 16, queued: 7, failed: 2 } },
  { timestamp: '2026-11-01T11:00:00Z', values: { completed: null, queued: 5, failed: null }, annotation: 'Collection paused' },
  { timestamp: '2026-11-01T12:00:00Z', values: { completed: 21, queued: 3, failed: 0 } },
  { timestamp: '2026-11-01T13:00:00Z', values: { completed: 11, queued: 1, failed: 1 }, incomplete: true },
]

function Activity() {
  const [short, setShort] = useState(false)
  const [selected, setSelected] = useState<string>()
  return (
    <TimezoneProvider storageKey="charts-story-zone" defaultTimeZone="UTC">
      <ChartCard label="Job activity" points={short ? points.slice(-3) : points} series={series} granularity="hour" viewSwitch
        controls={<Button aria-pressed={short} onClick={() => setShort(!short)}>Last three hours</Button>}
        onPointSelect={point => setSelected(point.timestamp)} />
      {selected && <p role="status">Selected <time dateTime={selected}>{selected}</time></p>}
    </TimezoneProvider>
  )
}

const meta = {
  title: 'Data/Charts',
  component: TimeSeriesChart,
  args: { label: 'Job activity', points, series, granularity: 'hour' },
} satisfies Meta<typeof TimeSeriesChart>
export default meta
type Story = StoryObj<typeof meta>

export const ActivityCard: Story = { render: () => <Activity /> }
export const Loading: Story = { args: { label: 'Daily activity', points: [], series, granularity: 'day', loading: true } }
export const CompactTrend: Story = {
  render: () => <StatTile label="Completed jobs" value={56} sparkline={<Sparkline data={[8, 16, null, 21, 11]} tone="positive" />} />,
}

const rankings: readonly BarChartItem[] = [
  { id: 'api', label: 'Public API', value: 42, detail: 'Last hour' },
  { id: 'jobs', label: 'Queue jobs', value: 26, tone: 'positive' },
  { id: 'timer', label: 'Scheduler', value: 12, tone: 'warning' },
  { id: 'paused', label: 'Paused jobs', value: 0 },
]

function CategoryRankings() {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [showTable, setShowTable] = useState(false)
  const [reset, setReset] = useState(false)
  const items = reset ? rankings.map(item => item.id === 'api' ? { ...item, value: 0 } : item) : rankings
  const selection = { selectedId, onSelect: setSelectedId, items }
  return (
    <div className="space-y-4">
      <Button variant="outline" aria-pressed={showTable} onClick={() => setShowTable(!showTable)}>Show values</Button>
      <Button variant="outline" aria-pressed={reset} onClick={() => setReset(!reset)}>Reset API count</Button>
      <BarChart {...selection} label="Requests by workload" view={showTable ? 'table' : 'chart'} />
      <BarChart {...selection} label="Requests by workload, vertical" orientation="vertical" />
    </div>
  )
}

export const CategoryBars: Story = { render: () => <CategoryRankings /> }

const balanceSeries: readonly TimeSeriesDef[] = [
  { key: 'incoming', label: 'Incoming', variant: 'bar', stackId: 'balance', tone: 'positive' },
  { key: 'outgoing', label: 'Outgoing', variant: 'bar', stackId: 'balance', tone: 'negative' },
  { key: 'adjusted', label: 'Adjustments', variant: 'bar', stackId: 'separate', tone: '3' },
  { key: 'target', label: 'Target', variant: 'line', tone: 'warning' },
]

const balancePoints = [[10, -10], [-5, 5], [5, 4], [-5, -4], [0, 3], [0, 0]].map(([incoming, outgoing], index) => ({
  timestamp: `2026-11-0${index + 1}T00:00:00Z`,
  values: { incoming, outgoing, adjusted: 2, target: 4 },
}))

function Balance() {
  const [showPoints, setShowPoints] = useState(true)
  return <ChartCard label="Job balance" height={260} granularity="day" series={balanceSeries}
    points={showPoints ? balancePoints : []} empty="No jobs for this period" viewSwitch summary="none"
    controls={<Button aria-pressed={showPoints} onClick={() => setShowPoints(!showPoints)}>Include activity</Button>} />
}

export const MixedStack: Story = { render: () => <Balance /> }

const queuedWork: readonly BarChartItem[] = [
  { id: 'api', label: 'API', value: 8 },
  { id: 'queue', label: 'Queue', value: 4 },
  { id: 'paused', label: 'Paused', value: 0 },
  { id: 'export', label: 'Export', value: 7 },
]

function UpdatingCategories() {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [queueValue, setQueueValue] = useState(4)
  const items = queuedWork.map(item => ({ ...item, value: item.id === 'queue' ? queueValue : item.value }))
  return (
    <div className="space-y-4" onKeyDown={event => {
      if (event.key === '0' && event.target instanceof Element && event.target.closest('figure')) setQueueValue(0)
    }}>
      <Button variant="outline" onClick={() => setQueueValue(queueValue === 0 ? 4 : 0)}>Change queue count</Button>
      <BarChart items={items} label="Horizontal workload" selectedId={selectedId} onSelect={setSelectedId} />
      <BarChart items={items} label="Vertical workload" orientation="vertical" selectedId={selectedId} onSelect={setSelectedId} />
      <BarChart items={items} label="Workload totals" view="table" selectedId={selectedId} />
    </div>
  )
}

export const CategoryRefresh: Story = { render: () => <UpdatingCategories /> }

function DenseCategories({ orientation, count, width }: {
  orientation: 'horizontal' | 'vertical'
  count: number
  width: number
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const items = Array.from({ length: count }, (_, index) => ({
    id: String(index),
    label: `Job${index}`,
    value: index === 0 ? 8 : 0,
  }))
  return (
    <div style={{ width }}>
      <BarChart label={orientation === 'horizontal' ? 'Horizontal queue' : 'Vertical queue'}
        items={items} orientation={orientation} height={220} selectedId={selectedId} onSelect={setSelectedId} />
      <p role="status">{selectedId === null ? 'All jobs' : `Selected Job${selectedId}`}</p>
    </div>
  )
}

export const DenseCategoryBars: Story = {
  render: () => <>
    <DenseCategories orientation="horizontal" count={16} width={820} />
    <DenseCategories orientation="vertical" count={20} width={300} />
  </>,
}
