import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button, StatTile } from '@sintezza/platform-ui-react'
import { ChartCard, Sparkline, TimeSeriesChart, type TimeSeriesDef, type TimeSeriesPoint } from '@sintezza/platform-ui-react/charts'
import { TimezoneProvider } from '@sintezza/platform-ui-react/timezone'

const series: readonly TimeSeriesDef[] = [
  { key: 'completed', label: 'Completed', tone: 'positive' },
  { key: 'queued', label: 'Queued', tone: 'warning', variant: 'line' },
  { key: 'failed', label: 'Failed', tone: 'negative', variant: 'bar' },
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
      <ChartCard label="Job activity" points={short ? points.slice(-3) : points} series={series} granularity="hour"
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
