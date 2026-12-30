import NumberFlow from '@number-flow/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { motionTokens } from '@sintezza/platform-ui-core'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { useReducedMotion } from './motion'

export interface AnimatedNumberProps {
  value: number
  format?: Intl.NumberFormatOptions & { notation?: 'standard' | 'compact' }
  /** Enable for user-triggered changes. NumberFlow respects reduced motion. */
  animated?: boolean
  /** Use false when the CSP requires external styles. */
  inlineStyles?: boolean
}

function InlineAnimatedNumber({ value, format, animated, locale }: AnimatedNumberProps & { locale: string }) {
  const [displayed, setDisplayed] = useState(value)
  const current = useRef(value)
  useEffect(() => {
    if (!animated || current.current === value) {
      current.current = value
      setDisplayed(value)
      return
    }
    const from = current.current
    const start = performance.now()
    let frame = requestAnimationFrame(function tick(now) {
      const progress = Math.min(1, (now - start) / motionTokens.panel)
      current.current = progress === 1 ? value : from + (value - from) * (1 - (1 - progress) ** 3)
      setDisplayed(current.current)
      if (progress < 1) frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [value, animated])
  const formatter = useMemo(() => new Intl.NumberFormat(locale, format), [locale, format])
  return <span className="tabular-nums">
    <span className="sr-only">{formatter.format(value)}</span>
    <span aria-hidden="true">{formatter.format(animated ? displayed : value)}</span>
  </span>
}

export function AnimatedNumber({ value, format, animated = false, inlineStyles = true }: AnimatedNumberProps) {
  const { locale } = useUIStrings()
  const reducedMotion = useReducedMotion()

  const animate = animated && reducedMotion === false
  if (!inlineStyles) return <InlineAnimatedNumber {...{ value, format, locale }} animated={animate} />

  return (
    <NumberFlow
      value={value}
      locales={locale}
      format={format}
      animated={animate}
      respectMotionPreference={false}
      transformTiming={{ duration: motionTokens.panel, easing: motionTokens.ease }}
      opacityTiming={{ duration: motionTokens.state, easing: motionTokens.ease }}
      className="tabular-nums"
    />
  )
}
