import { useEffect, useState, type RefObject } from 'react'
import {
  generateTheme, serializeTheme,
  type CustomTheme, type LanguageCode, type ThemePaletteId, type ThemeContrast, type ThemePreference,
} from '@sintezza/platform-ui-core'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { AccountMotionSwitch } from './account-motion-switch'
import { TimezoneTrigger } from './account-timezone-selector'
import { Button } from './button'
import { cn } from './cn'
import { DropdownMenu, DropdownMenuRadioGroup, DropdownMenuRadioItem } from './dropdown-menu'
import { Check, ChevronDown, Monitor, Moon, SlidersHorizontal, Sun } from './icons'
import { InlineRadioGroup } from './inline-radio-group'
import { Select } from './select'
import { createThemeController, currentTheme, runThemeTransition } from './theme'
import { Tooltip } from './tooltip'

type ThemeController = ReturnType<typeof createThemeController>
type TransitionOrigin = Parameters<typeof runThemeTransition>[1]

export function useAppearancePreferences(controller: ThemeController | null, open: boolean) {
  const [preferences, setPreferences] = useState(() => controller?.readPreferences() ?? null)
  const [customTheme, setCustomTheme] = useState(() => controller?.readCustomTheme() ?? null)
  const [recentCustomThemes, setRecentCustomThemes] = useState(() => controller?.readRecentCustomThemes() ?? [])

  const refresh = (source: ThemeController) => {
    const stored = source.readPreferences()
    const active = source.readCustomTheme()
    setPreferences(stored)
    setCustomTheme(active)
    setRecentCustomThemes(source.readRecentCustomThemes())
    return active ?? { accent: source.presetTokens(stored.palette, 'dark', stored.contrast).accent }
  }

  useEffect(() => {
    if (controller) refresh(controller)
  }, [controller])

  useEffect(() => {
    if (open && controller) refresh(controller)
  }, [open, controller])

  if (!controller || !preferences) return null

  return {
    preferences,
    palettePresets: controller.palettePresets,
    presetTokens: controller.presetTokens,
    customTheme,
    recentCustomThemes,
    readEditorTheme: () => refresh(controller),
    chooseTheme: (theme: ThemePreference, origin: TransitionOrigin) => runThemeTransition(() => {
      controller.applyTheme(theme)
      setPreferences(current => current ? { ...current, theme } : controller.readPreferences())
    }, origin),
    chooseContrast: (contrast: ThemeContrast, origin: TransitionOrigin) => runThemeTransition(() => {
      controller.applyContrast(contrast)
      setPreferences(current => current ? { ...current, contrast } : controller.readPreferences())
    }, origin),
    choosePreset: (palette: ThemePaletteId, origin: TransitionOrigin = focusedElement()) => runThemeTransition(() => {
      controller.applyPalette(palette)
      setCustomTheme(null)
      setPreferences(current => current ? { ...current, palette } : controller.readPreferences())
    }, origin),
    applyCustom: (theme: CustomTheme, onApply?: () => void) => runThemeTransition(() => {
      controller.applyCustomTheme(theme)
      setCustomTheme(theme)
      setRecentCustomThemes(controller.readRecentCustomThemes())
      onApply?.()
    }, focusedElement()),
    removeRecent: (theme: CustomTheme) => setRecentCustomThemes(controller.removeRecentCustomTheme(theme)),
    applyMotion: controller.applyMotion,
  }
}

function focusedElement() {
  return document.activeElement instanceof HTMLElement ? document.activeElement : null
}

type AppearancePreferences = ReturnType<typeof useAppearancePreferences>

interface LanguagePreferenceControl {
  value: string
  values: readonly string[]
  names: Readonly<Record<string, string>>
  onChange: (value: string) => void
}

interface PreferencesControlsProps {
  appearance: AppearancePreferences
  language?: LanguagePreferenceControl
  languageMenu?: boolean
  timezone?: Parameters<typeof TimezoneTrigger>[0]
  localeLanguage?: LanguageCode
  customThemeTriggerRef?: RefObject<HTMLButtonElement | null>
  onOpenCustomTheme: () => void
}

const SCHEME_OPTIONS = [
  { value: 'system', labelKey: 'accountThemeAuto', Icon: Monitor },
  { value: 'light', labelKey: 'accountThemeLight', Icon: Sun },
  { value: 'dark', labelKey: 'accountThemeDark', Icon: Moon },
] as const satisfies readonly { value: ThemePreference; labelKey: 'accountThemeAuto' | 'accountThemeLight' | 'accountThemeDark'; Icon: typeof Monitor }[]

const CONTRAST_OPTIONS = [
  { value: 'soft', labelKey: 'themeContrastSoft' },
  { value: 'balanced', labelKey: 'themeContrastBalanced' },
  { value: 'high', labelKey: 'themeContrastHigh' },
] as const satisfies readonly { value: ThemeContrast; labelKey: 'themeContrastSoft' | 'themeContrastBalanced' | 'themeContrastHigh' }[]

const preferenceRowClassName = 'flex min-h-7 items-center justify-between gap-2'
const preferenceLabelClassName = 'shrink-0 text-xs font-medium text-muted'
const swatchButtonClassName = 'ui-touch-target ui-control-feedback inline-flex size-[24px] items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus'

const preferenceSelectClassName = 'ui-touch-target ui-control-feedback h-8 gap-2 border-line bg-bg px-2.5 text-xs text-text hover:bg-hover'
export function PreferencesControls({
  appearance, language, languageMenu, timezone, localeLanguage, customThemeTriggerRef, onOpenCustomTheme,
}: PreferencesControlsProps) {
  const { t } = useUIStrings(localeLanguage)
  const resolvedThemeMode = currentTheme()
  const languageItems = language?.values.map(value => {
    const code = value.toUpperCase()
    const name = Object.hasOwn(language.names, value) ? language.names[value] : undefined
    return { value, label: code, name: name ?? code, ariaLabel: name && name !== code ? `${code}, ${name}` : code }
  }) ?? []
  const selectedLanguage = languageItems.find(item => item.value === language?.value)?.name ?? language?.value

  return <>
    {appearance && (
      <>
        <InlineRadioGroup
          label={t('themeMode')}
          value={appearance.preferences.theme}
          onValueChange={appearance.chooseTheme}
          items={SCHEME_OPTIONS.map(({ value, labelKey, Icon }) => ({
            value,
            label: t(labelKey),
            icon: <Icon aria-hidden="true" className="size-3.5 shrink-0" />,
          }))}
        />

        <div className={cn(preferenceRowClassName, 'max-sm:flex-wrap [@media(pointer:coarse)]:flex-wrap')}>
          <span className={preferenceLabelClassName}>{t('accountPalette')}</span>
          <div className="flex min-w-0 flex-wrap items-center justify-end" role="group" aria-label={t('palette')}>
            {appearance.palettePresets.map(({ id, label }) => {
              const active = !appearance.customTheme && appearance.preferences.palette === id
              const swatch = appearance.presetTokens(id, resolvedThemeMode, appearance.preferences.contrast)
              return (
                <Tooltip key={id} content={label} side="top" delay={200}>
                  <button
                    type="button"
                    aria-label={label}
                    aria-pressed={active}
                    onClick={(event) => appearance.choosePreset(id, event.detail ? event.nativeEvent : event.currentTarget)}
                    className={cn(swatchButtonClassName, 'group rounded-full')}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'inline-flex size-4 items-center justify-center rounded-full outline-offset-2',
                        active ? 'outline-2 outline-solid' : 'group-hover:outline group-hover:outline-1',
                      )}
                      style={{ backgroundColor: swatch.accent, outlineColor: swatch.accent }}
                    >
                      {active && (
                        <Check className="size-2.5" style={{ color: swatch['accent-ink'] }} />
                      )}
                    </span>
                  </button>
                </Tooltip>
              )
            })}
            {appearance.recentCustomThemes.length > 0 && (
              <span aria-hidden="true" className="mx-0.5 hidden h-4 w-px shrink-0 bg-line-strong sm:inline-block [@media(pointer:coarse)]:hidden" />
            )}
            {appearance.recentCustomThemes.map((item) => {
              const key = serializeTheme(item)
              const active = appearance.customTheme !== null && serializeTheme(appearance.customTheme) === key
              const swatch = generateTheme({ ...item, mode: resolvedThemeMode, contrast: appearance.preferences.contrast })
              const hex = (typeof item.accent === 'number' ? swatch.accent : item.accent).toUpperCase()
              const label = item.tintSurfaces ? t('themeRecentTinted', { hex }) : hex
              return (
                <Tooltip key={key} content={label} delay={200}>
                  <button
                    type="button"
                    aria-label={label}
                    aria-pressed={active}
                    onClick={() => appearance.applyCustom(item)}
                    className={cn(swatchButtonClassName, 'group rounded-md')}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'inline-flex size-4 items-center justify-center rounded-[5px] border border-line-strong outline-offset-1',
                        active ? 'outline-2 outline-solid outline-focus' : 'group-hover:outline group-hover:outline-line-strong',
                      )}
                      style={{ backgroundColor: swatch.accent }}
                    >
                      {active && <Check className="size-2.5" style={{ color: swatch['accent-ink'] }} />}
                    </span>
                  </button>
                </Tooltip>
              )
            })}
            <Tooltip content={t('customTheme')}>
              <button
                type="button"
                aria-label={t('customTheme')}
                aria-pressed={appearance.customTheme !== null}
                ref={customThemeTriggerRef}
                onClick={onOpenCustomTheme}
                className={cn(
                  swatchButtonClassName,
                  'ml-0.5 rounded-md border border-line bg-panel2 text-muted hover:border-line-strong hover:bg-hover hover:text-text aria-pressed:border-line-strong aria-pressed:text-text',
                )}
              >
                <SlidersHorizontal aria-hidden="true" className="size-3.5" />
              </button>
            </Tooltip>
          </div>
        </div>

        <div className={cn(preferenceRowClassName, 'flex-wrap')}>
          <span className={preferenceLabelClassName}>{t('themeContrast')}</span>
          <InlineRadioGroup
            compact
            wrapLabels
            className="min-w-0 grow basis-64 grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)]"
            label={t('themeContrast')}
            value={appearance.preferences.contrast}
            onValueChange={appearance.chooseContrast}
            items={CONTRAST_OPTIONS.map(({ value, labelKey }) => ({
              value,
              label: t(labelKey),
            }))}
          />
        </div>
        <AccountMotionSwitch applyMotion={appearance.applyMotion} language={localeLanguage} />
      </>
    )}

    {language && languageItems.length > 0 && (
      <div className={preferenceRowClassName}>
        <span className={preferenceLabelClassName}>{t('accountLanguage')}</span>
        <div className={languageItems.length <= 2 ? 'w-24' : 'min-w-0 w-36'}>
          {languageItems.length <= 3 ? (
            <InlineRadioGroup
              compact
              label={t('language')}
              value={language.value}
              onValueChange={language.onChange}
              items={languageItems}
            />
          ) : languageMenu ? (
            <DropdownMenu
              align="end"
              aria-label={t('language')}
              trigger={
                <Button variant="outline" size="sm" aria-label={`${t('language')}: ${selectedLanguage}`}
                  className="h-8 w-full justify-between bg-bg text-left">
                  <span className="truncate">{selectedLanguage}</span>
                  <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted" />
                </Button>
              }
            >
              <DropdownMenuRadioGroup value={language.value} onValueChange={language.onChange}>
                {languageItems.map(({ value, name }) => (
                  <DropdownMenuRadioItem key={value} value={value}>{name}</DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenu>
          ) : (
            <Select
              aria-label={t('language')}
              portalLabel={t('language')}
              value={language.value}
              onValueChange={language.onChange}
              options={languageItems.map(({ value, name }) => ({ value, label: name }))}
              className={preferenceSelectClassName}
            />
          )}
        </div>
      </div>
    )}
    {timezone && <TimezoneTrigger {...timezone} language={localeLanguage} />}
  </>
}
