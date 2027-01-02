import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import type { LanguageCode, MotionPreference } from '@sintezza/platform-ui-core'
import { useReducedMotion } from './motion'
import { Switch } from './toggles'

export function AccountMotionSwitch({ applyMotion, language }: { applyMotion: (preference: MotionPreference) => void; language?: LanguageCode }) {
  const { t } = useUIStrings(language)
  const reducedMotion = useReducedMotion()
  return (
    <label className="flex min-h-7 cursor-pointer items-center justify-between gap-2">
      <span className="shrink-0 text-xs font-medium text-muted">{t('accountAnimations')}</span>
      <Switch className="ui-account-motion-switch" checked={!reducedMotion} onCheckedChange={enabled => applyMotion(enabled ? 'on' : 'off')} />
    </label>
  )
}
