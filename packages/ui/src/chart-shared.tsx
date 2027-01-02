import { useState, type ReactNode } from 'react'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { Skeleton } from '@heroui/react/skeleton'
import { SegmentedControl } from './tabs'

export type ChartSeriesTone = '1' | '2' | '3' | '4' | '5' | 'positive' | 'negative' | 'warning'

export const chartIncompleteClassName = 'rounded border border-line bg-panel2 px-1.5 py-0.5 text-[11px] font-medium leading-tight text-muted'

export type ChartView = 'chart' | 'table'

export interface TimeSeriesDef {
  key: string
  label: string
  tone?: ChartSeriesTone
  variant?: 'area' | 'line' | 'bar'
  dashed?: boolean
  stackId?: string
}

export interface TimeSeriesPoint {
  /** ISO-8601 timestamp at the start of the bucket. */
  timestamp: string
  incomplete?: boolean
  annotation?: string
  values: Record<string, number | null>
}

export interface TimeSeriesChartProps {
  points: readonly TimeSeriesPoint[]
  series: readonly TimeSeriesDef[]
  granularity: 'hour' | 'day' | 'week'
  label: string
  height?: number
  formatValue?: (value: number) => string
  onPointSelect?: (point: TimeSeriesPoint, seriesKey?: string) => void
  tableSort?: 'asc' | 'desc'
  tableShowTotal?: boolean
  tableTotalLabel?: string
  tableSelectionMode?: 'cell' | 'row'
  showDataTable?: boolean
  dataTableDefaultOpen?: boolean
  view?: ChartView
  defaultView?: ChartView
  onViewChange?: (view: ChartView) => void
  viewSwitch?: boolean
  loading?: boolean
  error?: ReactNode
  empty?: ReactNode
}

const tones = ['1', '2', '3', '4', '5'] as const

export function seriesTone(series: { tone?: ChartSeriesTone }, index: number) {
  return series.tone ?? tones[index % tones.length]
}

export function chartColor(tone: ChartSeriesTone) {
  return `var(--ui-chart-${tone})`
}

export function seriesDash(series: TimeSeriesDef) {
  if (series.dashed) return '4 4'
  if (series.tone === 'negative') return '6 3'
  if (series.tone === 'warning') return '2 3'
}

export function pointValue(point: TimeSeriesPoint, key: string) {
  const value = Object.hasOwn(point.values, key) ? point.values[key] : null
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

export function ChartGradient({ id, tone }: { id: string; tone: ChartSeriesTone }) {
  return (
    <linearGradient id={id} x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" className="ui-chart-gradient-start" stopColor={chartColor(tone)} />
      <stop offset="100%" stopColor={chartColor(tone)} stopOpacity={0} />
    </linearGradient>
  )
}

export function SeriesMarker({ series, index }: { series: TimeSeriesDef; index: number }) {
  const stroke = chartColor(seriesTone(series, index))
  return (
    <svg aria-hidden="true" width="18" height="10" viewBox="0 0 18 10" className="shrink-0">
      <path d="M1 5h16" stroke={stroke} strokeWidth={2} strokeDasharray={seriesDash(series)} />
    </svg>
  )
}

export function useChartView({ view, defaultView, onViewChange }: Pick<TimeSeriesChartProps, 'view' | 'defaultView' | 'onViewChange'>) {
  const [localView, setLocalView] = useState(defaultView ?? 'chart')
  return {
    activeView: view ?? localView,
    changeView(next: string) {
      if (next !== 'chart' && next !== 'table') return
      if (view === undefined) setLocalView(next)
      onViewChange?.(next)
    },
  }
}

export function ChartViewSwitch({ value, onValueChange }: { value: ChartView; onValueChange: (view: string) => void }) {
  const { t } = useUIStrings()
  return <SegmentedControl label={t('chartDisplay')} value={value} onValueChange={onValueChange} items={[
    { value: 'chart', label: t('chartView') },
    { value: 'table', label: t('chartTableView') },
  ]} />
}

export function ChartFrame({ height, children }: { height: number; children: ReactNode }) {
  return (
    <div className="relative" style={{ minHeight: height }}>
      <svg aria-hidden="true" height={height} className="block w-full" />
      <div className="absolute inset-0 grid place-items-center overflow-auto">{children}</div>
    </div>
  )
}

export function ChartSkeleton({ height }: { height: number }) {
  return (
    <div role="status" aria-busy="true">
      <ChartFrame height={height}><Skeleton aria-hidden="true" className="size-full" /></ChartFrame>
    </div>
  )
}
