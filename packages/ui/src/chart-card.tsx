import type { ReactNode } from 'react'
import { AnimatedNumber } from './animated-number'
import { Card } from './card'
import { formatTimeZoneOffset, useTimezone } from './timezone'
import { pointValue, SeriesMarker, type TimeSeriesChartProps } from './chart-shared'
import { TimeSeriesChart } from './time-series-chart'

export interface ChartCardProps extends TimeSeriesChartProps {
  controls?: ReactNode
}

export function ChartCard({ controls, ...chart }: ChartCardProps) {
  const timezone = useTimezone()
  const badge = timezone.badgeLabel ?? formatTimeZoneOffset(timezone.timeZone)

  return (
    <Card title={
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span>{chart.label}</span>
        <span className="rounded border border-line px-1.5 text-xs font-normal tabular-nums" title={timezone.timeZone}>{badge}</span>
      </span>
    } action={controls == null ? undefined : <div className="flex min-w-0 max-w-full flex-wrap gap-2">{controls}</div>}>
      <dl className="mb-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {chart.series.map((series, index) => {
          const total = chart.points.reduce<number | null>((sum, point) => {
            const value = pointValue(point, series.key)
            return value === null ? sum : (sum ?? 0) + value
          }, null)
          return (
            <div key={series.key} className="flex flex-wrap items-baseline gap-x-2">
              <dt className="flex items-center gap-1.5"><SeriesMarker series={series} index={index} />{series.label}</dt>
              <dd className="font-semibold">{total === null ? '–' : <AnimatedNumber value={total} animated inlineStyles={false} />}</dd>
            </div>
          )
        })}
      </dl>
      <TimeSeriesChart {...chart} />
    </Card>
  )
}
