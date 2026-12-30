import { useId, useMemo } from 'react'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { Area, Bar, CartesianGrid, ComposedChart, Line, Rectangle, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ErrorBoundary } from './error-boundary'
import { useReducedMotion } from './motion'
import { useTimezone } from './timezone'
import {
  ChartFrame, ChartGradient, ChartSkeleton, ChartViewSwitch, chartColor, pointValue,
  seriesDash, SeriesMarker, seriesTone, useChartView, type TimeSeriesChartProps,
} from './chart-shared'

type PlotProps = Pick<TimeSeriesChartProps, 'points' | 'series' | 'onPointSelect'> & {
  height: number
  formatValue: (value: number) => string
  formatTick: (timestamp: string) => string
  formatDate: (timestamp: string) => string
}

function TimeSeriesPlot({ points, series, onPointSelect, height, formatValue, formatTick, formatDate }: PlotProps) {
  const id = useId()
  const { t } = useUIStrings()
  const reducedMotion = useReducedMotion()
  const last = points.length - 1
  const unfinished = Boolean(points[last]?.incomplete)
  const data = useMemo(() => points.map((point, index) => {
    const row: Record<string, number | null> = { index }
    series.forEach(({ key, variant }, seriesIndex) => {
      const value = pointValue(point, key)
      const separateTail = unfinished && variant !== 'bar'
      row[`value${seriesIndex}`] = separateTail && index === last ? null : value
      if (separateTail) row[`tail${seriesIndex}`] = index >= last - 1 ? value : null
    })
    return row
  }), [points, series, last, unfinished])

  const animation = { isAnimationActive: reducedMotion === false, animationDuration: 380, animationEasing: 'ease-out' } as const
  const activeDot = { r: 4, stroke: 'var(--ui-panel)', strokeWidth: 2 }

  return (
    <ResponsiveContainer width="100%" height={height} minWidth={0}>
      <ComposedChart
        data={data}
        accessibilityLayer={false}
        stackOffset="sign"
        className={onPointSelect ? 'cursor-pointer' : undefined}
        margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
        onClick={onPointSelect ? ({ activeTooltipIndex }) => {
          if (activeTooltipIndex == null) return
          const point = points[Number(activeTooltipIndex)]
          if (point) onPointSelect(point)
        } : undefined}
      >
        <defs>
          {series.map((item, index) => item.variant !== 'line' && item.variant !== 'bar' && (
            <ChartGradient key={item.key} id={`${id}-${index}`} tone={seriesTone(item, index)} />
          ))}
        </defs>
        <CartesianGrid vertical={false} stroke="var(--ui-chart-grid)" strokeDasharray="3 3" />
        <XAxis
          dataKey="index"
          tickFormatter={(index: number) => {
            const point = points[index]
            return point ? formatTick(point.timestamp) : ''
          }}
          minTickGap={28} interval="preserveStartEnd" padding={{ left: 8, right: 8 }}
          axisLine={false} tickLine={false}
          tick={{ fill: 'var(--ui-chart-axis)', fontSize: 11, className: 'tabular-nums' }}
        />
        <YAxis
          width={56} tickCount={5} domain={['auto', 'auto']} tickFormatter={formatValue}
          axisLine={false} tickLine={false}
          tick={{ fill: 'var(--ui-chart-axis)', fontSize: 11, className: 'tabular-nums' }}
        />
        <Tooltip
          filterNull={false} isAnimationActive={false}
          allowEscapeViewBox={{ x: false, y: false }}
          cursor={{ stroke: 'var(--ui-chart-cursor)', strokeWidth: 1, fill: 'none' }}
          content={({ active, label }) => {
            if (!active || label == null) return null
            const point = points[Number(label)]
            if (!point) return null
            return (
              <div role="status" className="ui-chart-tooltip space-y-2 rounded-lg border p-2.5 text-xs tabular-nums">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <time className="font-semibold" dateTime={point.timestamp}>{formatDate(point.timestamp)}</time>
                  {point.incomplete && <span className="rounded border border-current px-1.5">{t('chartIncomplete')}</span>}
                </div>
                <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1">
                  {series.map((item, index) => {
                    const value = pointValue(point, item.key)
                    return (
                      <div key={item.key} className="col-span-2 grid grid-cols-subgrid">
                        <dt className="flex min-w-0 items-center gap-2"><SeriesMarker series={item} index={index} /><span>{item.label}</span></dt>
                        <dd className="text-right">{value === null ? t('chartMissingValue') : formatValue(value)}</dd>
                      </div>
                    )
                  })}
                </dl>
                {point.annotation && <p className="border-t border-[var(--ui-chart-tooltip-border)] pt-1.5">{point.annotation}</p>}
                {onPointSelect && <p>{t('chartSelectPoint')}</p>}
              </div>
            )
          }}
        />
        {series.map((item, index) => {
          const color = chartColor(seriesTone(item, index))
          const dataKey = `value${index}`
          if (item.variant === 'bar') {
            return (
              <Bar key={item.key} {...animation} dataKey={dataKey} fill={color} stackId={item.stackId}
                shape={({ x, y, width, height: barHeight, index: pointIndex }) => (
                  <Rectangle
                    x={x} y={y} width={width} height={barHeight} fill={color}
                    fillOpacity={points[pointIndex]?.incomplete ? 0.3 : 1}
                    stroke={color} strokeDasharray={points[pointIndex]?.incomplete ? '4 4' : seriesDash(item)}
                  />
                )}
              />
            )
          }

          const Plot = item.variant === 'line' ? Line : Area
          const fill = item.variant === 'line' ? 'none' : `url(#${id}-${index})`
          const common = { ...animation, type: 'monotone' as const, stroke: color, strokeWidth: 2, fill, connectNulls: false, activeDot }
          const dot = (tail: boolean) => ({ cx, cy, index: pointIndex }: { cx?: number; cy?: number; index?: number }) => {
            if (pointIndex == null || cx == null || cy == null || !Number.isFinite(cx) || !Number.isFinite(cy)) return <g />
            const point = points[pointIndex]
            if (!point || (tail && pointIndex !== last) || pointValue(point, item.key) === null) return <g />
            const isolated = [points[pointIndex - 1], points[pointIndex + 1]].every(neighbor => !neighbor || pointValue(neighbor, item.key) === null)
            return point.annotation || isolated
              ? <circle cx={cx} cy={cy} r={3} fill={color} stroke="var(--ui-panel)" strokeWidth={1} />
              : <g />
          }
          return [
            <Plot key={item.key} {...common} dataKey={dataKey} strokeDasharray={seriesDash(item)} dot={dot(false)} />,
            unfinished && <Plot key={`${index}-tail`} {...common} dataKey={`tail${index}`} strokeDasharray="4 4" dot={dot(true)} />,
          ]
        })}
      </ComposedChart>
    </ResponsiveContainer>
  )
}

function ChartDataTable({ points, series, onPointSelect, label, formatValue, formatDate }: Omit<PlotProps, 'height' | 'formatTick'> & { label: string }) {
  const { t } = useUIStrings()
  return (
    <div className="max-w-full overflow-x-auto">
      <table className="w-full border-collapse text-sm tabular-nums">
        <caption className="sr-only">{label}</caption>
        <thead>
          <tr className="border-b border-line">
            <th scope="col" className="p-2 text-left">{t('chartTime')}</th>
            {series.map(item => <th key={item.key} scope="col" className="p-2 text-right">{item.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {points.map((point, index) => {
            const date = formatDate(point.timestamp)
            return (
              <tr key={index} className="border-b border-line">
                <th scope="row" className="p-2 text-left font-normal">
                  <time dateTime={point.timestamp}>{date}</time>
                  {point.incomplete && <span className="block text-xs text-muted">{t('chartIncomplete')}</span>}
                  {point.annotation && <span className="block text-xs text-muted">{point.annotation}</span>}
                </th>
                {series.map(item => {
                  const value = pointValue(point, item.key)
                  const formatted = value === null ? null : formatValue(value)
                  return (
                    <td key={item.key} className="p-2 text-right">
                      {formatted === null ? <><span aria-hidden="true">–</span><span className="sr-only">{t('chartMissingValue')}</span></>
                        : onPointSelect && value !== 0 ? (
                          <button type="button" onClick={() => onPointSelect(point, item.key)}
                            aria-label={`${item.label}, ${date}, ${formatted}`}
                            className="min-h-11 rounded px-2 text-accent-text sm:min-h-8 underline underline-offset-4 hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus">
                            {formatted}
                          </button>
                        ) : formatted}
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export function TimeSeriesChart({
  points, series, granularity, label, height = 220, formatValue, onPointSelect,
  showDataTable = true, dataTableDefaultOpen = false, view, defaultView, onViewChange,
  viewSwitch = false, loading = false, error, empty,
}: TimeSeriesChartProps) {
  const { locale, t } = useUIStrings()
  const timezone = useTimezone()
  const numberFormat = useMemo(() => new Intl.NumberFormat(locale), [locale])
  const formatNumber = formatValue ?? ((value: number) => numberFormat.format(value))
  const formatTick = (timestamp: string) => granularity === 'hour'
    ? timezone.formatTime(timestamp, { locale, hour: '2-digit', minute: '2-digit' })
    : timezone.formatDateTime(timestamp, { locale, day: 'numeric', month: 'short' })
  const formatDate = (timestamp: string) => timezone.formatDateTime(timestamp, {
    locale, day: 'numeric', month: 'short', year: 'numeric',
    ...(granularity === 'hour' ? { hour: '2-digit', minute: '2-digit' } : {}),
  })
  const hasData = points.length > 0 && series.length > 0
  const { activeView, changeView } = useChartView({ view, defaultView, onViewChange })
  const legacyTable = showDataTable && !viewSwitch && view === undefined && defaultView === undefined
  const table = hasData && <ChartDataTable {...{ points, series, onPointSelect, label, formatDate }} formatValue={formatNumber} />

  return (
    <figure aria-label={label} className="ui-time-series-chart m-0 min-w-0 space-y-2">
      {viewSwitch && <ChartViewSwitch value={activeView} onValueChange={changeView} />}
      {loading ? <ChartSkeleton height={height} /> : error != null ? (
        <ChartFrame height={height}><div role="alert">{error}</div></ChartFrame>
      ) : hasData && activeView === 'table' ? (
        <div className="overflow-auto" style={{ height }}>{table}</div>
      ) : hasData ? (
        <ErrorBoundary
          resetKeys={[points, series]}
          fallback={() => <ChartFrame height={height}><p role="alert">{t('chartFailed')}</p></ChartFrame>}
        >
          <TimeSeriesPlot {...{ points, series, onPointSelect, height, formatTick, formatDate }} formatValue={formatNumber} />
        </ErrorBoundary>
      ) : (
        <ChartFrame height={height}><div className="text-sm text-text">{empty ?? t('chartEmpty')}</div></ChartFrame>
      )}
      {legacyTable && (hasData ? (
        <details open={dataTableDefaultOpen || undefined}>
          <summary className="w-fit cursor-pointer rounded py-3 text-sm sm:py-1 text-text underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            {t('chartDataTable')}
          </summary>
          {table}
        </details>
      ) : <div aria-hidden="true" className="h-11 sm:h-7" />)}
    </figure>
  )
}
