import NumberFlow from '@number-flow/react'
import { motionTokens } from '@artefactoo/platform-ui-core'
import { useUIStrings } from '@artefactoo/platform-ui-core/i18n'

export interface AnimatedNumberProps {
  value: number
  format?: Intl.NumberFormatOptions & { notation?: 'standard' | 'compact' }
  /** Enable for user-triggered changes. NumberFlow respects reduced motion. */
  animated?: boolean
}

export function AnimatedNumber({ value, format, animated = false }: AnimatedNumberProps) {
  const { locale } = useUIStrings()

  return (
    <NumberFlow
      value={value}
      locales={locale}
      format={format}
      animated={animated}
      transformTiming={{ duration: motionTokens.panel, easing: motionTokens.ease }}
      opacityTiming={{ duration: motionTokens.state, easing: motionTokens.ease }}
      className="tabular-nums"
    />
  )
}
