import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  BROWSER_TIMEZONE, createThemeController, isFirstRunSetupDone, markFirstRunSetupDone, palettes, useTimezone,
  type SetupPreferenceOptions, type ThemeControllerOptions, type ThemePreference,
} from '@sintezza/platform-ui-core'
import { languageNames, useUILanguage, useUILanguageControl, useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { Button } from './button'
import { Dialog } from './dialog'
import { OnboardingPreferences } from './onboarding-preferences'

const defaultLanguages = ['ru', 'en'] as const
const defaultZones = ['UTC', 'Europe/London', 'Europe/Berlin', 'Europe/Moscow', 'Asia/Dubai', 'Asia/Tashkent', 'America/New_York']
const defaultThemeKeys = { themeStorageKey: 'app-theme', paletteStorageKey: 'app-palette' }
const schemes = ['light', 'dark', 'system'] as const
const schemeLabels = { light: 'themeLight', dark: 'themeDark', system: 'themeSystem' } as const

export interface FirstRunSetupDialogProps extends SetupPreferenceOptions {
  open?: boolean
  title?: string
  description?: ReactNode
  languages?: readonly string[]
  language?: string
  onLanguageChange?: (language: string) => void
  timeZones?: readonly string[]
  themeOptions?: ThemeControllerOptions
  onComplete?: () => void
  onSkip?: () => void
}

export function FirstRunSetupDialog(props: FirstRunSetupDialogProps) {
  const persistFallbackLanguage = useUILanguageControl() === null
  return (
    <OnboardingPreferences cookieDomain={props.cookieDomain} languages={props.languages}>
      <SetupDialog {...props} persistFallbackLanguage={persistFallbackLanguage} />
    </OnboardingPreferences>
  )
}

function SetupDialog({
  open, cookieDomain, setupKey, title, description, languages, language, onLanguageChange,
  timeZones = defaultZones, themeOptions, onComplete, onSkip, persistFallbackLanguage,
}: FirstRunSetupDialogProps & { persistFallbackLanguage: boolean }) {
  const languageControl = useUILanguageControl<string>()
  const fallbackLanguage = useUILanguage<string>()
  const availableLanguages = languages ?? languageControl?.languages ?? defaultLanguages
  const requestedLanguage = language ?? languageControl?.language ?? fallbackLanguage
  const currentLanguage = availableLanguages.find(value => value === requestedLanguage) ?? availableLanguages[0] ?? requestedLanguage
  const { t } = useUIStrings(currentLanguage)
  const [automaticOpen, setAutomaticOpen] = useState(false)
  const visible = open ?? automaticOpen
  const timezone = useTimezone()
  const controller = useMemo(() => createThemeController({
    ...defaultThemeKeys, cookieDomain, ...themeOptions,
  }), [themeOptions, cookieDomain])
  const [appearance, setAppearance] = useState(controller.readPreferences)

  useEffect(() => {
    if (open === undefined) setAutomaticOpen(!isFirstRunSetupDone({ cookieDomain, setupKey }))
  }, [open, cookieDomain, setupKey])

  useEffect(() => {
    if (visible) setAppearance(controller.readPreferences())
  }, [controller, visible])

  const finish = (skip: boolean) => {
    markFirstRunSetupDone({ cookieDomain, setupKey })
    setAutomaticOpen(false)
    if (skip) onSkip?.()
    else onComplete?.()
  }
  const zones = [...new Set([BROWSER_TIMEZONE, timezone.preference, ...timeZones])]
  const names: Readonly<Record<string, string>> = { ...languageNames, ...languageControl?.languageNames }

  return (
    <Dialog
      open={visible}
      title={title ?? t('setupTitle')}
      description={description ?? t('setupDescription')}
      descriptionVisible
      closeDisabled
      scrollLock="css"
      onClose={() => {}}
      size="compact"
      footer={<div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={() => finish(true)}>{t('setupSkip')}</Button>
        <Button onClick={() => finish(false)}>{t('setupContinue')}</Button>
      </div>}
    >
      <div className="grid gap-3">
        <SetupSelect label={t('language')} value={currentLanguage}
          options={availableLanguages.map(value => ({ value, label: names[value] ?? value }))}
          onChange={value => {
            if (!onLanguageChange || persistFallbackLanguage) languageControl?.setLanguage(value)
            onLanguageChange?.(value)
          }}
        />
        <SetupSelect label={t('themeMode')} value={appearance.theme}
          options={schemes.map(value => ({ value, label: t(schemeLabels[value]) }))}
          onChange={value => {
            controller.applyTheme(value as ThemePreference)
            setAppearance(controller.readPreferences())
          }}
        />
        <SetupSelect label={t('setupPalette')} value={appearance.palette}
          options={palettes.map(({ id, label }) => ({ value: id, label }))}
          onChange={value => {
            controller.applyPalette(value)
            setAppearance(controller.readPreferences())
          }}
        />
        <SetupSelect label={t('timezone')} value={timezone.preference}
          options={zones.map(value => ({ value, label: value === BROWSER_TIMEZONE ? t('setupBrowserTimezone') : value }))}
          onChange={timezone.setPreference}
        />
      </div>
    </Dialog>
  )
}

function SetupSelect({ label, value, options, onChange }: {
  label: string
  value: string
  options: readonly { value: string; label: string }[]
  onChange: (value: string) => void
}) {
  return (
    <label className="grid gap-1">
      <span className="text-xs font-medium text-muted">{label}</span>
      <select value={value} onChange={event => onChange(event.target.value)}
        className="ui-touch-target h-8 w-full min-w-0 rounded-md border border-control bg-panel2 px-2 text-sm text-text hover:border-control-hover focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        {options.map(option => <option value={option.value} key={option.value}>{option.label}</option>)}
      </select>
    </label>
  )
}
