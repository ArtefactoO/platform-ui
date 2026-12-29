import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import type { MotionPreference } from '@sintezza/platform-ui-core'
import { useReducedMotion } from './motion'
import { Switch } from './toggles'

export function AccountMotionSwitch({ applyMotion }: { applyMotion: (preference: MotionPreference) => void }) {
  const { t } = useUIStrings()
  const reducedMotion = useReducedMotion()
  return (
    <label className="flex min-h-7 cursor-pointer items-center justify-between gap-2">
      <span className="shrink-0 text-xs font-medium text-muted">{t('accountAnimations')}</span>
      <Switch checked={!reducedMotion} onCheckedChange={enabled => applyMotion(enabled ? 'on' : 'off')} />
    </label>
  )
}
