import React, { useState } from 'react'
import { Button, StatTile } from '@sintezza/platform-ui-react'
import { ChartCard, Sparkline, TimeSeriesChart, type TimeSeriesDef, type TimeSeriesPoint } from '@sintezza/platform-ui-react/charts'
import { createThemeController } from '@sintezza/platform-ui-react/theme'
import { TimezoneProvider, useTimezone } from '@sintezza/platform-ui-react/timezone'

const series: readonly TimeSeriesDef[] = [
  { key: 'jobs.total', label: 'Completed', tone: '1' },
  { key: 'queued', label: 'Queued', tone: 'warning', variant: 'line' },
  { key: 'failed', label: 'Failed', tone: 'negative', variant: 'bar' },
]
const counts = [8, 16, null, 25, 21, 11]
function makePoints(granularity: 'hour' | 'day'): TimeSeriesPoint[] {
  return counts.map((value, index) => ({
    timestamp: new Date(Date.UTC(2026, 10, granularity === 'day' ? index + 1 : 1, granularity === 'hour' ? index + 9 : 0)).toISOString(),
    values: { 'jobs.total': value, queued: index === 2 ? null : index + 1, failed: index % 2 },
    annotation: index === counts.length - 1 ? 'Collection notes' : undefined,
    incomplete: index === counts.length - 1,
  }))
}
const hourly = makePoints('hour')
const daily = makePoints('day')
const selectedPoints = hourly.slice(-4)
const settings = createThemeController({ themeStorageKey: 'fixture-theme', paletteStorageKey: 'fixture-palette' })

function ChartSurface() {
  const timezone = useTimezone()
  const [short, setShort] = useState(false)
  const [selection, setSelection] = useState('')
  return (
    <main>
      <h1>Activity</h1>
      <div className="fixture-chart-controls">
        <Button onClick={() => settings.applyTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light')}>Switch theme</Button>
        <Button onClick={() => settings.applyPalette('violet')}>Switch palette</Button>
        <Button onClick={() => settings.applyMotion('off')}>Reduce motion</Button>
        <Button onClick={() => timezone.setPreference('Asia/Kolkata')}>Switch timezone</Button>
      </div>
      <ChartCard label="Hourly activity" points={short ? selectedPoints : hourly} series={series} granularity="hour"
        controls={<Button aria-pressed={short} onClick={() => setShort(!short)}>Recent hours</Button>}
        onPointSelect={(point, key) => setSelection(`${point.timestamp} ${key ?? 'bucket'}`)} />
      <output data-chart-selection>{selection}</output>
      <TimeSeriesChart label="Daily activity" points={daily} series={series} granularity="day" height={180} />
      <StatTile label="Completed jobs" value={81} sparkline={<Sparkline data={counts} tone="positive" />} />
      <Sparkline data={[3, null, 5]} height={28} label="Trend" />
    </main>
  )
}

const resizeSeries = [
  { key: 'requests', label: 'Количество запросов после повторной отправки за выбранный период' },
  { key: 'errors', label: 'Ошибки обработки' },
]
const resizePoints = Array.from({ length: 10 }, (_, index) => ({
  timestamp: new Date(Date.UTC(2026, 11, 30, index + 1)).toISOString(),
  values: { requests: 1, errors: 2 },
  incomplete: index === 9,
}))

function ResizeChart({ mode }: { mode: 'row' | 'cell' }) {
  const [height, setHeight] = useState(143)
  const [selections, setSelections] = useState<string[]>([])
  return (
    <main>
      <Button onClick={() => setHeight(previous => previous === 143 ? 300 : 143)}>Toggle table height</Button>
      <ChartCard label="Resizable table" view="table" summary="none" height={height} granularity="hour"
        points={resizePoints} series={resizeSeries} tableSelectionMode={mode}
        onPointSelect={(point, key) => setSelections(previous => [...previous, `${resizePoints.indexOf(point)} ${key ?? 'row'}`])} />
      <output data-chart-selection>{selections.join(', ')}</output>
    </main>
  )
}

export function ChartsFixture({ resizeMode }: { resizeMode?: string | null }) {
  return (
    <TimezoneProvider storageKey="fixture-chart-timezone" defaultTimeZone="UTC">
      {resizeMode === 'row' || resizeMode === 'cell' ? <ResizeChart mode={resizeMode} /> : <ChartSurface />}
    </TimezoneProvider>
  )
}
