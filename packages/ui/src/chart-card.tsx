import type { ReactNode } from 'react'
import { AnimatedNumber } from './animated-number'
import { Card } from '@heroui/react/card'
import { formatTimeZoneOffset, useTimezone } from './timezone'
import { ChartViewSwitch, pointValue, SeriesMarker, useChartView, type TimeSeriesChartProps } from './chart-shared'
import { TimeSeriesChart } from './time-series-chart'

export interface ChartCardProps extends TimeSeriesChartProps {
  controls?: ReactNode
  /** Last uses the last available value in the supplied point order. */
  summary?: 'sum' | 'last' | 'none' | ((points: TimeSeriesChartProps['points'], key: string) => number | null)
}

export function ChartCard({ controls, summary = 'sum', viewSwitch = false, ...chart }: ChartCardProps) {
  const { activeView, changeView } = useChartView(chart)
  const timezone = useTimezone()
  const badge = timezone.badgeLabel ?? formatTimeZoneOffset(timezone.timeZone)

  return (
    <Card className="min-w-0">
      <Card.Header className="flex-row flex-wrap items-center justify-between gap-2">
        <Card.Title className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>{chart.label}</span>
          <span className="rounded border border-line px-1.5 text-xs font-normal tabular-nums" title={timezone.timeZone}>{badge}</span>
        </Card.Title>
        {(controls != null || viewSwitch) && <div className="flex flex-wrap items-center gap-2">
          {controls}
          {viewSwitch && <ChartViewSwitch value={activeView} onValueChange={changeView} />}
        </div>}
      </Card.Header>
      <Card.Content className="min-w-0">
      {summary !== 'none' && <dl className="mb-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {chart.series.map((series, index) => {
          const total = typeof summary === 'function' ? summary(chart.points, series.key)
            : chart.points.reduce<number | null>((result, point) => {
              const value = pointValue(point, series.key)
              if (value === null || summary === 'last') return value ?? result
              return (result ?? 0) + value
            }, null)
          return (
            <div key={series.key} className="flex flex-wrap items-baseline gap-x-2">
              <dt className="flex items-center gap-1.5"><SeriesMarker series={series} index={index} />{series.label}</dt>
              <dd className="font-semibold">{total === null ? '–' : <AnimatedNumber value={total} animated inlineStyles={false} />}</dd>
            </div>
          )
        })}
      </dl>}
      <TimeSeriesChart {...chart} view={viewSwitch ? activeView : chart.view} />
      </Card.Content>
    </Card>
  )
}
