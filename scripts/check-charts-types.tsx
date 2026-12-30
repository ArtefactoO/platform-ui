import { BarChart, ChartCard, Sparkline, TimeSeriesChart } from '@sintezza/platform-ui-react/charts'
import type { BarChartItem, BarChartProps, ChartSeriesTone, ChartView, TimeSeriesChartProps } from '@sintezza/platform-ui-react/charts'

const tone: ChartSeriesTone = 'positive'
const props: TimeSeriesChartProps = {
  label: 'Activity',
  granularity: 'hour',
  points: [{ timestamp: '2026-01-01T10:00:00Z', values: { count: null }, incomplete: true }],
  series: [{ key: 'count', label: 'Count', tone, variant: 'bar', stackId: 'totals' }],
  onPointSelect(point, key) {
    const timestamp: string = point.timestamp
    const series: string | undefined = key
    return [timestamp, series]
  },
}

const items: readonly BarChartItem[] = [{ id: 'api', label: 'API', value: 3, tone, detail: 'Three jobs' }]
const bars: BarChartProps = { items, label: 'Job totals', selectedId: null, onSelect: (id: string | null) => void id }
const view: ChartView = 'table'

export const charts = <>
  <TimeSeriesChart {...props} showDataTable dataTableDefaultOpen />
  <BarChart {...bars} orientation="vertical" view={view} />
  <ChartCard {...props} viewSwitch defaultView={view} onViewChange={(next: ChartView) => void next} controls={<button type="button">Period</button>} />
  <ChartCard {...props} granularity="week" summary={(points, key) => points.at(-1)?.values[key] ?? null} />
  <Sparkline data={[1, null, 2]} tone={tone} />
</>
