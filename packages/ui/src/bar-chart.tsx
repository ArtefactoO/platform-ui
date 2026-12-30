import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { Bar, BarChart as RechartsBarChart, CartesianGrid, Rectangle, ResponsiveContainer, Tooltip, XAxis, YAxis, type BarShapeProps } from 'recharts'
import { chartColor, ChartFrame, ChartSkeleton, seriesTone, type ChartSeriesTone, type ChartView } from './chart-shared'
import { cn } from './cn'
import { ErrorBoundary } from './error-boundary'
import { useReducedMotion } from './motion'

export interface BarChartItem {
  id: string
  label: string
  value: number
  tone?: ChartSeriesTone
  detail?: string
}

export interface BarChartProps {
  items: readonly BarChartItem[]
  label: string
  orientation?: 'horizontal' | 'vertical'
  height?: number
  formatValue?: (value: number) => string
  selectedId?: string | null
  onSelect?: (id: string | null) => void
  view?: ChartView
  loading?: boolean
  error?: ReactNode
  empty?: ReactNode
}

const tick = { fill: 'var(--ui-chart-axis)', fontSize: 11 }
const axis = { axisLine: false, tickLine: false, tick } as const

interface FocusedCategory {
  id: string
  node: SVGGElement
}

interface BarSelection {
  horizontal: boolean
  selectedId: BarChartProps['selectedId']
  onSelect: BarChartProps['onSelect']
  formatNumber: (value: number) => string
  focusedCategory: RefObject<FocusedCategory | null>
}

const BarSelectionContext = createContext<BarSelection | null>(null)

function CategoryBar({ x, y, width, height, index, payload }: BarShapeProps) {
  const selection = useContext(BarSelectionContext)
  const item: BarChartItem | undefined = payload
  const ref = useRef<SVGGElement>(null)
  const focusedCategory = selection?.focusedCategory
  const categoryId = item?.id
  const setNode = useCallback((node: SVGGElement | null) => {
    const previous = ref.current
    // React detaches the ref before removing the node, while focus is still observable.
    if (!node && previous && focusedCategory?.current?.node === previous &&
      previous.ownerDocument.activeElement !== previous) {
      focusedCategory.current = null
    }
    ref.current = node
  }, [focusedCategory])
  useLayoutEffect(() => {
    const node = ref.current
    const previous = focusedCategory?.current
    // Recharts can remount its SVG tree after a data update.
    if (node && previous && previous.id === categoryId && !previous.node.isConnected &&
      node.ownerDocument.activeElement === node.ownerDocument.body) {
      node.focus({ preventScroll: true })
    }
  }, [categoryId, focusedCategory])
  if (!selection || !item) return null

  const { horizontal, selectedId, onSelect, formatNumber } = selection
  const color = chartColor(seriesTone(item, index))
  const opacity = selectedId != null && selectedId !== item.id ? 0.4 : 1
  const cx = horizontal ? x : x + width / 2
  const cy = horizontal ? y + height / 2 : y
  const zero = item.value === 0
  // The rendered bar thickness fits inside its category band.
  const hitRadius = Math.min(12, (horizontal ? height : width) / 2)
  const markerRadius = Math.min(4, hitRadius)
  const mark = zero ? (
    <>
      {onSelect && <circle cx={cx} cy={cy} r={hitRadius} fill="transparent" />}
      <circle cx={cx} cy={cy} r={markerRadius} fill={color} opacity={opacity} />
    </>
  ) : (
    <Rectangle x={x} y={y} width={width} height={height} fill={color} radius={3} opacity={opacity} />
  )

  if (!onSelect) return mark
  const pressed = selectedId === item.id
  const select = () => onSelect(pressed ? null : item.id)
  return (
    <g ref={setNode} role="button" tabIndex={0} aria-pressed={pressed} aria-label={`${item.label}, ${formatNumber(item.value)}`}
      className="ui-bar-chart-category cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-focus"
      onFocus={event => {
        selection.focusedCategory.current = { id: item.id, node: event.currentTarget }
      }}
      onBlur={event => {
        if (event.currentTarget.isConnected && selection.focusedCategory.current?.node === event.currentTarget) {
          selection.focusedCategory.current = null
        }
      }}
      onClick={select} onKeyDown={event => {
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        select()
      }}>
      {mark}
    </g>
  )
}

// Keep the shape renderer stable when only selection or display labels change.
const renderCategoryBar = (props: BarShapeProps) => <CategoryBar {...props} />

export function BarChart({
  items, label, orientation = 'horizontal', height = 220, formatValue,
  selectedId, onSelect, view = 'chart', loading = false, error, empty,
}: BarChartProps) {
  const { locale, t } = useUIStrings()
  const reducedMotion = useReducedMotion()
  const numberFormat = useMemo(() => new Intl.NumberFormat(locale), [locale])
  const formatNumber = formatValue ?? numberFormat.format
  const data = useMemo(() => items.filter(item => Number.isFinite(item.value)), [items])
  const byId = useMemo(() => new Map(data.map(item => [item.id, item])), [data])
  const focusedCategory = useRef<FocusedCategory | null>(null)
  useLayoutEffect(() => {
    const selected = focusedCategory.current
    if (selected && (view !== 'chart' || loading || error != null || !onSelect || !byId.has(selected.id))) {
      focusedCategory.current = null
    }
  }, [view, loading, error, onSelect, byId])
  const horizontal = orientation === 'horizontal'
  const select = (id: string) => onSelect?.(selectedId === id ? null : id)
  const formatCategory = useCallback((id: string) => {
    const category = byId.get(id)?.label ?? ''
    return category.length > 16 ? category.slice(0, 15) + '…' : category
  }, [byId])

  return (
    <figure aria-label={label} className="ui-bar-chart m-0 min-w-0">
      {loading ? <ChartSkeleton height={height} /> : error != null ? (
        <ChartFrame height={height}><div role="alert">{error}</div></ChartFrame>
      ) : data.length === 0 ? (
        <ChartFrame height={height}><div className="text-sm text-text">{empty ?? t('chartEmpty')}</div></ChartFrame>
      ) : view === 'table' ? (
        <div className="overflow-auto" style={{ height }}>
          <table className="w-full border-collapse text-sm tabular-nums">
            <caption className="sr-only">{label}</caption>
            <thead>
              <tr className="border-b border-line">
                <th scope="col" className="p-2 text-left">{t('chartCategory')}</th>
                <th scope="col" className="p-2 text-right">{t('chartValue')}</th>
              </tr>
            </thead>
            <tbody>
              {data.map(item => (
                <tr key={item.id} className="border-b border-line">
                  <th scope="row" className={cn(
                    'p-2 text-left font-normal',
                    !onSelect && selectedId === item.id && 'bg-accent-soft font-semibold text-accent-text',
                  )}>
                    {onSelect ? (
                      <button type="button" aria-pressed={selectedId === item.id} onClick={() => select(item.id)}
                        className="min-h-11 rounded px-2 text-accent-text sm:min-h-8 underline underline-offset-4 hover:bg-hover aria-pressed:bg-accent-soft aria-pressed:font-semibold focus-visible:outline-2 focus-visible:outline-focus">
                        {item.label}
                      </button>
                    ) : item.label}
                    {item.detail && <span className="block text-xs text-muted">{item.detail}</span>}
                  </th>
                  <td className="p-2 text-right">{formatNumber(item.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ErrorBoundary resetKeys={[items]} fallback={() => <ChartFrame height={height}><p role="alert">{t('chartFailed')}</p></ChartFrame>}>
          <BarSelectionContext.Provider value={{ horizontal, selectedId, onSelect, formatNumber, focusedCategory }}>
            <ResponsiveContainer width="100%" height={height} minWidth={0}>
              <RechartsBarChart data={data} accessibilityLayer={false} layout={horizontal ? 'vertical' : 'horizontal'}
                margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
                <CartesianGrid horizontal={!horizontal} vertical={horizontal} stroke="var(--ui-chart-grid)" strokeDasharray="3 3" />
                {horizontal ? (
                  <>
                    <XAxis {...axis} type="number" tickFormatter={formatNumber} />
                    <YAxis {...axis} type="category" dataKey="id" width={104} tickFormatter={formatCategory} />
                  </>
                ) : (
                  <>
                    <XAxis {...axis} type="category" dataKey="id" tickFormatter={formatCategory} minTickGap={20} />
                    <YAxis {...axis} type="number" width={56} tickFormatter={formatNumber} />
                  </>
                )}
                <Tooltip isAnimationActive={false} cursor={{ fill: 'var(--ui-chart-cursor)', fillOpacity: 0.15 }}
                  content={({ active, payload }) => {
                    const item = byId.get(payload?.[0]?.payload?.id)
                    return active && item ? (
                      <div className="ui-chart-tooltip space-y-1 rounded-lg border p-2.5 text-xs tabular-nums">
                        <div className="font-semibold">{item.label}</div>
                        <div>{formatNumber(item.value)}</div>
                        {item.detail && <div>{item.detail}</div>}
                      </div>
                    ) : null
                  }} />
                <Bar dataKey="value" maxBarSize={32} isAnimationActive={reducedMotion === false}
                  shape={renderCategoryBar} />
              </RechartsBarChart>
            </ResponsiveContainer>
          </BarSelectionContext.Provider>
        </ErrorBoundary>
      )}
    </figure>
  )
}
