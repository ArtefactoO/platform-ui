import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ComponentProps, ReactNode } from 'react'
import { createI18n } from './i18n'
import { BarChart } from './bar-chart'
import { ChartCard } from './chart-card'
import { Sparkline } from './chart-sparkline'
import { TimeSeriesChart } from './time-series-chart'
import type { TimeSeriesChartProps } from './chart-shared'

const mocks = vi.hoisted(() => ({ broken: false }))

vi.mock('recharts', async importOriginal => {
  const actual = await importOriginal<typeof import('recharts')>()
  const Container = ({ children }: { children: ReactNode }) => <div>{children}</div>
  const Plot = ({ children, stackOffset }: { children: ReactNode; stackOffset?: string }) => {
    if (mocks.broken) throw new Error('Plot failure')
    return <svg data-stack-offset={stackOffset}>{children}</svg>
  }
  const mockSeries = (name: string) => ({ isAnimationActive }: { isAnimationActive: boolean }) =>
    <g data-testid={name} data-animated={String(isAnimationActive)} />
  const Area = ({ isAnimationActive, dot }: ComponentProps<typeof actual.Area>) =>
    <g data-testid="area" data-animated={String(isAnimationActive)}>
      {typeof dot === 'function' && [0, 1, 2, 3, 4].map(index =>
        <g key={index}>{dot({ index, cx: index * 10, cy: 5, points: [], dataKey: 'value', payload: null, value: null })}</g>,
      )}
    </g>

  return {
    ...actual,
    ResponsiveContainer: Container, ComposedChart: Plot, AreaChart: Plot,
    Area, Line: mockSeries('line'), Bar: mockSeries('bar'),
  }
})

it('marks only isolated finite values in a chart sparkline', () => {
  const { rerender } = render(<Sparkline data={[3, null, 5]} label="Trend" />)
  const markers = () => Array.from(screen.getByRole('img', { name: 'Trend' }).querySelectorAll('circle'),
    circle => circle.getAttribute('cx'))
  expect(markers()).toEqual(['0', '20'])
  rerender(<Sparkline data={[3, 4, NaN, 5, Infinity]} label="Trend" />)
  expect(markers()).toEqual(['30'])
  rerender(<Sparkline data={[5]} label="Trend" />)
  expect(markers()).toEqual(['0'])
})

const chart: TimeSeriesChartProps = {
  label: 'Activity',
  granularity: 'hour',
  points: [{
    timestamp: '2026-03-01T10:00:00Z',
    incomplete: true,
    values: { completed: 3, queued: 0, failed: null },
  }],
  series: [
    { key: 'completed', label: 'Completed' },
    { key: 'queued', label: 'Queued', variant: 'line' },
    { key: 'failed', label: 'Failed', variant: 'bar' },
  ],
}

afterEach(() => {
  delete document.documentElement.dataset.motion
  mocks.broken = false
  vi.restoreAllMocks()
})

describe('TimeSeriesChart', () => {
  it('keeps the data table usable after an SVG error', () => {
    const onPointSelect = vi.fn()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mocks.broken = true
    render(<TimeSeriesChart {...chart} onPointSelect={onPointSelect} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Не удалось отобразить график')
    screen.getByText('Показать значения таблицей').click()
    const table = screen.getByRole('table', { name: 'Activity' })
    const button = within(table).getByRole('button', { name: /^Completed/ })
    expect(within(table).getAllByRole('button')).toEqual([button])
    expect(within(table).getByText('Нет значения')).toBeInTheDocument()
    button.click()
    expect(onPointSelect).toHaveBeenCalledWith(chart.points[0], 'completed')
  })

  it('uses custom language messages and preserves the plot height during loading', () => {
    const { Provider } = createI18n({ page: { uz: 'Faollik' } }, {
      storageKey: 'charts-language-test',
      languages: ['uz'],
      uiMessages: { chartDataTable: { uz: 'Jadvalni ochish' } },
    })
    const { rerender } = render(<Provider><TimeSeriesChart {...chart} loading height={241} /></Provider>)
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('figure').querySelector('svg')).toHaveAttribute('height', '241')
    rerender(<Provider><TimeSeriesChart {...chart} /></Provider>)
    expect(screen.getByText('Jadvalni ochish')).toBeInTheDocument()
    expect(screen.getByText('Yig‘ilmoqda')).toBeInTheDocument()
  })

  it('disables animations on every series when the application motion preference changes', async () => {
    document.documentElement.dataset.motion = 'full'
    render(<><TimeSeriesChart {...chart} /><Sparkline data={[1, 2, 3]} /></>)
    const plots = ['area', 'line', 'bar'].flatMap(name => screen.getAllByTestId(name))
    expect(plots).toHaveLength(6)
    for (const plot of plots) expect(plot).toHaveAttribute('data-animated', 'true')
    await act(async () => { document.documentElement.dataset.motion = 'reduced' })
    for (const plot of plots) expect(plot).toHaveAttribute('data-animated', 'false')
  })
})

it('summarizes weekly points by sum, last available value, or a caller function', () => {
  const props = {
    ...chart, granularity: 'week' as const,
    points: [...chart.points,
      { timestamp: '2026-03-08T10:00:00Z', values: { completed: 5 } },
      { timestamp: '2026-03-15T10:00:00Z', values: { completed: null } },
    ],
  }
  const { container, rerender } = render(<ChartCard {...props} />)
  const values = () => [...container.querySelectorAll('dd')].map(element => (element.querySelector('.sr-only') ?? element).textContent)
  expect(values()).toEqual(['8', '0', '–'])
  rerender(<ChartCard key="last" {...props} summary="last" />)
  expect(values()).toEqual(['5', '0', '–'])
  rerender(<ChartCard key="custom" {...props} summary={(points, key) => key === 'completed' ? points.length : null} />)
  expect(values()).toEqual(['3', '–', '–'])
  rerender(<ChartCard {...props} summary="none" />)
  expect(values()).toEqual([])
})

it('uses a fixed table area for the switch, including controlled and empty views', () => {
  const onViewChange = vi.fn()
  const { rerender } = render(<ChartCard {...chart} viewSwitch height={143} onViewChange={onViewChange} />)
  fireEvent.click(screen.getByRole('radio', { name: 'Таблица' }))
  const table = screen.getByRole('table', { name: 'Activity' })
  expect(table.closest('details')).toBeNull()
  expect(table.closest('[style]')).toHaveStyle({ height: '143px' })
  expect(onViewChange).toHaveBeenLastCalledWith('table')
  rerender(<ChartCard {...chart} viewSwitch height={143} view="chart" onViewChange={onViewChange} />)
  fireEvent.click(screen.getByRole('radio', { name: 'Таблица' }))
  expect(onViewChange).toHaveBeenCalledTimes(2)
  expect(screen.queryByRole('table')).not.toBeInTheDocument()
  rerender(<ChartCard {...chart} viewSwitch height={143} view="table" points={[]} />)
  expect(screen.getByText('Нет данных').closest('[style]')).toHaveStyle({ minHeight: '143px' })
})

it('preserves a populated plot and table with a configured empty fallback', () => {
  const empty = 'No jobs for this period'
  const { rerender } = render(<TimeSeriesChart {...chart} height={180} empty={empty} />)
  expect(screen.getByTestId('bar')).toBeInTheDocument()
  expect(screen.queryByText(empty)).not.toBeInTheDocument()
  rerender(<TimeSeriesChart {...chart} view="table" empty={empty} />)
  expect(screen.getByRole('table', { name: 'Activity' })).toBeVisible()
  expect(screen.queryByText(empty)).not.toBeInTheDocument()
  rerender(<TimeSeriesChart {...chart} points={[]} height={180} view="table" empty={empty} />)
  expect(screen.getByText(empty).closest('[style]')).toHaveStyle({ minHeight: '180px' })
  expect(screen.queryByRole('table')).not.toBeInTheDocument()
})

it('offsets positive and negative series separately in the composited plot', () => {
  render(<TimeSeriesChart {...chart} />)
  expect(screen.getByTestId('bar').closest('svg')).toHaveAttribute('data-stack-offset', 'sign')
})

it('can start with the legacy details table open', () => {
  render(<TimeSeriesChart {...chart} dataTableDefaultOpen />)
  expect(screen.getByRole('table', { name: 'Activity' }).closest('details')).toHaveAttribute('open')
})

it('uses the same category selection in the bar table as in the plot', () => {
  const onSelect = vi.fn()
  const items = [{ id: 'a', label: 'Queue', value: 12, detail: 'Last hour' }] as const
  const { rerender } = render(<BarChart label="Counts" items={items} view="table" onSelect={onSelect} />)
  fireEvent.click(screen.getByRole('button', { name: 'Queue' }))
  expect(onSelect).toHaveBeenLastCalledWith('a')
  rerender(<BarChart label="Counts" items={items} view="table" onSelect={onSelect} selectedId="a" />)
  const queue = screen.getByRole('button', { name: 'Queue', pressed: true })
  expect(queue).toHaveClass('aria-pressed:bg-accent-soft', 'aria-pressed:font-semibold')
  fireEvent.click(queue)
  expect(onSelect).toHaveBeenLastCalledWith(null)
  expect(screen.getByText('Last hour')).toBeVisible()
})
