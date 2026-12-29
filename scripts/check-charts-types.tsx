import { ChartCard, Sparkline, TimeSeriesChart } from '@sintezza/platform-ui-react/charts'
import type { ChartSeriesTone, TimeSeriesChartProps } from '@sintezza/platform-ui-react/charts'

const tone: ChartSeriesTone = 'positive'
const props: TimeSeriesChartProps = {
  label: 'Activity',
  granularity: 'hour',
  points: [{ timestamp: '2026-01-01T10:00:00Z', values: { count: null }, incomplete: true }],
  series: [{ key: 'count', label: 'Count', tone, variant: 'area' }],
  onPointSelect(point, key) {
    const timestamp: string = point.timestamp
    const series: string | undefined = key
    return [timestamp, series]
  },
}

export const charts = <>
  <TimeSeriesChart {...props} />
  <ChartCard {...props} controls={<button type="button">Period</button>} />
  <ChartCard {...props} granularity="week" summary={(points, key) => points.at(-1)?.values[key] ?? null} />
  <Sparkline data={[1, null, 2]} tone={tone} />
</>
