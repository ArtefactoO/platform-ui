import { useMemo, type ReactNode } from 'react'
import { TimezoneProvider, useOptionalTimezone } from '@sintezza/platform-ui-core'
import { createI18n, useUILanguageControl } from '@sintezza/platform-ui-core/i18n'

export function OnboardingPreferences({ children, cookieDomain, languages }: {
  children: ReactNode
  cookieDomain?: string
  languages?: readonly string[]
}) {
  const language = useUILanguageControl()
  const timezone = useOptionalTimezone()
  const languageList = languages?.length ? languages.join(',') : undefined
  const { Provider } = useMemo(() => createI18n({}, {
    cookieDomain, languages: languageList?.split(','), storageKey: 'app-language',
  }), [cookieDomain, languageList])
  const localized = language ? children : <Provider>{children}</Provider>
  return timezone ? localized : <TimezoneProvider cookieDomain={cookieDomain} storageKey="app-timezone">{localized}</TimezoneProvider>
}
