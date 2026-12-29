import NumberFlow from '@number-flow/react'
import { motionTokens } from '@sintezza/platform-ui-core'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { useReducedMotion } from './motion'

export interface AnimatedNumberProps {
  value: number
  format?: Intl.NumberFormatOptions & { notation?: 'standard' | 'compact' }
  /** Enable for user-triggered changes. NumberFlow respects reduced motion. */
  animated?: boolean
}

export function AnimatedNumber({ value, format, animated = false }: AnimatedNumberProps) {
  const { locale } = useUIStrings()
  const reducedMotion = useReducedMotion()

  return (
    <NumberFlow
      value={value}
      locales={locale}
      format={format}
      animated={animated && reducedMotion === false}
      respectMotionPreference={false}
      transformTiming={{ duration: motionTokens.panel, easing: motionTokens.ease }}
      opacityTiming={{ duration: motionTokens.state, easing: motionTokens.ease }}
      className="tabular-nums"
    />
  )
}
