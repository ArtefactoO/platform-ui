import { useId, useState } from 'react'
import { cn } from './cn'

export interface SparklineProps {
  data: readonly number[]
  tone?: 'accent' | 'ok' | 'warn' | 'danger' | 'neutral'
  width?: number
  height?: number
  area?: boolean
  showLastDot?: boolean
  interactive?: boolean
  formatValue?: (value: number, index: number) => string
  label?: string
  className?: string
}

const tones = {
  accent: 'text-accent-text',
  ok: 'text-ok',
  warn: 'text-warn',
  danger: 'text-danger',
  neutral: 'text-muted',
}

export function Sparkline({
  data, tone = 'accent', width = 96, height = 28, area = true, showLastDot = true,
  interactive = false, formatValue = String, label, className,
}: SparklineProps) {
  const gradient = useId()
  const tooltipId = useId()
  const [selected, setSelected] = useState<number | null>(null)
  const w = Math.max(8, Number.isFinite(width) ? width : 96)
  const h = Math.max(8, Number.isFinite(height) ? height : 28)

  let min = Infinity
  let max = -Infinity
  const samples = data.flatMap((value, index) => {
    if (!Number.isFinite(value)) return []
    min = Math.min(min, value)
    max = Math.max(max, value)
    return [{ value, index }]
  })
  const scale = Math.max(Math.abs(min), Math.abs(max)) || 1
  const range = max / scale - min / scale
  const points = samples.map(({ value, index }) => ({
    value, index,
    x: data.length === 1 ? w / 2 : 4 + (w - 8) * (index / (data.length - 1)),
    y: range > 0 ? h - 4 - (h - 8) * ((value / scale - min / scale) / range) : h / 2,
  }))
  const first = points[0]
  const last = points.at(-1)
  const active = interactive && selected !== null ? points[selected] : undefined
  const path = points.map(({ x, y }, index) => (index === 0 ? 'M' : 'L') + x + ' ' + y).join(' ')
  const keyboard = interactive && label !== undefined && points.length > 0

  return (
    <span
      className={cn('relative inline-flex max-w-full align-middle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus', tones[tone], className)}
      role={label === undefined ? undefined : 'img'}
      aria-label={label}
      aria-hidden={label === undefined ? true : undefined}
      aria-describedby={keyboard && active ? tooltipId : undefined}
      tabIndex={keyboard ? 0 : undefined}
      onFocus={keyboard ? () => setSelected(points.length - 1) : undefined}
      onBlur={keyboard ? () => setSelected(null) : undefined}
      onKeyDown={keyboard ? (event) => {
        if (event.key === 'Escape') {
          if (selected !== null) event.stopPropagation()
          setSelected(null)
        } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault()
          const step = event.key === 'ArrowLeft' ? -1 : 1
          setSelected(Math.max(0, Math.min(points.length - 1, (selected ?? points.length - 1) + step)))
        }
      } : undefined}
    >
      <svg
        aria-hidden="true"
        viewBox={'0 0 ' + w + ' ' + h}
        width={w}
        height={h}
        className="h-auto max-w-full"
        onPointerMove={interactive && last ? (event) => {
          const bounds = event.currentTarget.getBoundingClientRect()
          if (!bounds.width) return
          const x = (event.clientX - bounds.left) / bounds.width * w
          let nearest = 0
          for (let i = 1; i < points.length; i++) {
            if (Math.abs(points[i].x - x) < Math.abs(points[nearest].x - x)) nearest = i
          }
          setSelected(nearest)
        } : undefined}
        onPointerLeave={interactive ? () => setSelected(null) : undefined}
      >
        {area && first && last && points.length > 1 && <>
          <defs>
            <linearGradient id={gradient} x2="0" y2="1">
              <stop stopColor="currentColor" stopOpacity="0.22" />
              <stop offset="1" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={path + ' L' + last.x + ' ' + h + ' H' + first.x + ' Z'} fill={'url(#' + gradient + ')'} />
        </>}
        {points.length > 1 && <path d={path} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />}
        {last && showLastDot && <circle cx={last.x} cy={last.y} r="2" fill="currentColor" />}
        {last && !showLastDot && points.length === 1 && (
          <path d={'M' + (last.x - 1) + ' ' + last.y + ' h2'} stroke="currentColor" strokeWidth="1.5" />
        )}
        {active && <>
          <path d={'M' + active.x + ' 0 V' + h} stroke="currentColor" strokeOpacity="0.4" />
          <circle cx={active.x} cy={active.y} r="3" fill="currentColor" />
        </>}
      </svg>
      {active && (
        <span id={tooltipId} className="pointer-events-none absolute inset-x-0 bottom-full z-10 mb-1 rounded border border-line bg-panel px-1.5 py-0.5 text-center text-xs tabular-nums text-text [overflow-wrap:anywhere]">
          {formatValue(active.value, active.index)}
        </span>
      )}
    </span>
  )
}
