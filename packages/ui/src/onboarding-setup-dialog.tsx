import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  createThemeController, isFirstRunSetupDone, markFirstRunSetupDone, useTimezone,
  type CustomPalette, type CustomTheme, type SetupPreferenceOptions, type ThemeControllerOptions,
} from '@sintezza/platform-ui-core'
import { languageNames, useUILanguage, useUILanguageControl, useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { TimezonePicker } from './account-timezone-selector'
import { CustomThemeEditor } from './custom-theme-editor'
import { ChevronLeft } from './icons'
import { PreferencesControls, useAppearancePreferences } from './preferences-controls'
import { Button } from './button'
import { Dialog } from './dialog'
import { OnboardingPreferences } from './onboarding-preferences'

const defaultLanguages = ['ru', 'en'] as const
const defaultThemeKeys = { themeStorageKey: 'app-theme', paletteStorageKey: 'app-palette' }
type SetupView = 'preferences' | 'timezone' | { theme: CustomTheme }

export interface FirstRunSetupDialogProps extends SetupPreferenceOptions {
  open?: boolean
  title?: string
  description?: ReactNode
  languages?: readonly string[]
  language?: string
  onLanguageChange?: (language: string) => void
  timeZones?: readonly string[]
  themeOptions?: ThemeControllerOptions<readonly CustomPalette[] | undefined>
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
  timeZones, themeOptions, onComplete, onSkip, persistFallbackLanguage,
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
  const appearance = useAppearancePreferences(controller, visible)
  const [view, setView] = useState<SetupView>('preferences')
  const timezoneTriggerRef = useRef<HTMLButtonElement>(null)
  const customThemeTriggerRef = useRef<HTMLButtonElement>(null)
  const backRef = useRef<HTMLButtonElement>(null)
  const editingTheme = typeof view === 'object'
  const inPreferences = view === 'preferences'

  const closeView = () => {
    const trigger = editingTheme ? customThemeTriggerRef : timezoneTriggerRef
    setView('preferences')
    window.requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }))
  }

  useEffect(() => {
    if (open === undefined) setAutomaticOpen(!isFirstRunSetupDone({ cookieDomain, setupKey }))
  }, [open, cookieDomain, setupKey])

  useEffect(() => {
    if (!visible) setView('preferences')
  }, [visible])

  useEffect(() => {
    if (editingTheme) backRef.current?.focus({ preventScroll: true })
  }, [editingTheme])

  const finish = (skip: boolean) => {
    markFirstRunSetupDone({ cookieDomain, setupKey })
    setAutomaticOpen(false)
    if (skip) onSkip?.()
    else onComplete?.()
  }
  const names: Readonly<Record<string, string>> = { ...languageNames, ...languageControl?.languageNames }

  return (
    <Dialog
      open={visible}
      title={editingTheme ? t('customTheme') : title ?? t('setupTitle')}
      description={inPreferences ? description ?? t('setupDescription') : undefined}
      descriptionVisible
      closeDisabled
      hideCloseButton
      slot="onboarding-dialog"
      overlayClassName="ui-onboarding-scrim"
      onClose={() => {}}
      size="compact"
      footer={inPreferences ? <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={() => finish(true)}>{t('setupSkip')}</Button>
        <Button onClick={() => finish(false)}>{t('setupContinue')}</Button>
      </div> : undefined}
    >
      <div
        data-slot="setup-preferences"
        className="max-[360px]:-mx-2 max-[360px]:[&_[role=radiogroup]>button]:px-0.5"
        onKeyDown={event => {
          if (event.key === 'Escape' && !inPreferences) {
            event.preventDefault()
            closeView()
          }
        }}
      >
        {view === 'timezone' && (
          <TimezonePicker preference={timezone.preference} onChange={timezone.setPreference}
            onBack={closeView} timeZones={timeZones} language={currentLanguage} />
        )}
        {editingTheme && appearance && (
          <div className="space-y-3">
            <Button ref={backRef} variant="ghost" size="sm" onClick={closeView}>
              <ChevronLeft aria-hidden="true" className="size-4" />
              {t('back')}
            </Button>
            <CustomThemeEditor
              initialTheme={view.theme}
              language={currentLanguage}
              contrast={appearance.preferences.contrast}
              recentThemes={appearance.recentCustomThemes}
              activeTheme={appearance.customTheme}
              onApply={theme => appearance.applyCustom(theme, closeView)}
              onSelectRecent={theme => appearance.applyCustom(theme, closeView)}
              onRemoveRecent={appearance.removeRecent}
              onReset={() => {
                appearance.choosePreset(appearance.preferences.palette)
                closeView()
              }}
            />
          </div>
        )}
        {inPreferences && (
          <div className="space-y-2 max-[360px]:space-y-1">
            <PreferencesControls
              appearance={appearance}
              localeLanguage={currentLanguage}
              customThemeTriggerRef={customThemeTriggerRef}
              onOpenCustomTheme={() => {
                if (appearance) setView({ theme: appearance.readEditorTheme() })
              }}
              languageMenu
              language={{
                value: currentLanguage,
                values: availableLanguages,
                names,
                onChange: value => {
                  if (!onLanguageChange || persistFallbackLanguage) languageControl?.setLanguage(value)
                  onLanguageChange?.(value)
                },
              }}
              timezone={{ preference: timezone.preference, triggerRef: timezoneTriggerRef, onOpen: () => setView('timezone') }}
            />
          </div>
        )}
      </div>
    </Dialog>
  )
}
