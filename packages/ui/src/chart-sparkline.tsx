import { useId, useMemo } from 'react'
import { Area, AreaChart, ResponsiveContainer, YAxis } from 'recharts'
import { useReducedMotion } from './motion'
import { ChartGradient, chartColor, type ChartSeriesTone } from './chart-shared'

export interface SparklineProps {
  data: readonly (number | null)[]
  tone?: ChartSeriesTone
  width?: number
  height?: number
  label?: string
}

export function Sparkline({ data, tone = '1', width = 96, height = 32, label }: SparklineProps) {
  const id = useId()
  const reducedMotion = useReducedMotion()
  const values = useMemo(() => data.map(value => ({
    value: typeof value === 'number' && Number.isFinite(value) ? value : null,
  })), [data])
  const color = chartColor(tone)
  const isIsolated = (index: number) => values[index]?.value != null &&
    values[index - 1]?.value == null && values[index + 1]?.value == null
  return (
    <span role={label === undefined ? undefined : 'img'} aria-label={label}
      aria-hidden={label === undefined ? true : undefined}
      style={{ width }} className="ui-chart-sparkline inline-block max-w-full align-middle">
      <ResponsiveContainer width="100%" height={height} minWidth={0}>
        <AreaChart data={values} accessibilityLayer={false} margin={{ top: 3, right: 3, bottom: 3, left: 3 }}>
          <defs><ChartGradient id={id} tone={tone} /></defs>
          <YAxis hide domain={['auto', 'auto']} />
          <Area dataKey="value" type="monotone" stroke={color} strokeWidth={2}
            fill={`url(#${id})`} connectNulls={false}
            dot={values.some((_, index) => isIsolated(index)) && (({ index, cx, cy }) =>
              isIsolated(index) && cx != null && cy != null ? <circle cx={cx} cy={cy} r={2} fill={color} /> : null)}
            isAnimationActive={reducedMotion === false} animationDuration={380} animationEasing="ease-out" />
        </AreaChart>
      </ResponsiveContainer>
    </span>
  )
}
