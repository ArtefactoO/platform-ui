import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { themeContrasts, type CustomPalette, type CustomTheme, type ThemePaletteId, type ThemeContrast, type ThemePreference } from '@sintezza/platform-ui-core'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { Button } from './button'
import { CustomThemeEditor } from './custom-theme-editor'
import { Dialog } from './dialog'
import { DropdownMenu, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator } from './dropdown-menu'
import { IconButton } from './icon-button'
import { Check, Monitor, Moon, Palette, Sun } from './icons'
import { Tabs } from './tabs'
import { createThemeController, initTheme, runThemeTransition, type ThemeControllerOptions } from './theme'

export interface ThemeControlsProps extends ThemeControllerOptions<readonly CustomPalette[] | undefined> {}

const schemeIcons = { light: Sun, dark: Moon, system: Monitor } as const
const schemeLabels = { light: 'themeLight', dark: 'themeDark', system: 'themeSystem' } as const
const schemes = ['light', 'dark', 'system'] as const
const contrastLabels = { soft: 'themeContrastSoft', balanced: 'themeContrastBalanced', high: 'themeContrastHigh' } as const

export function ThemeControls({ paletteStorageKey, themeStorageKey, defaultPalette, customPalettes, customThemeStorageKey, recentCustomThemesStorageKey, contrastStorageKey, motionStorageKey, cookieDomain }: ThemeControlsProps) {
  const { t } = useUIStrings()
  const contrastLabelId = useId()
  const options = useMemo(
    () => ({ paletteStorageKey, themeStorageKey, defaultPalette, customPalettes, customThemeStorageKey, recentCustomThemesStorageKey, contrastStorageKey, motionStorageKey, cookieDomain }),
    [paletteStorageKey, themeStorageKey, defaultPalette, customPalettes, customThemeStorageKey, recentCustomThemesStorageKey, contrastStorageKey, motionStorageKey, cookieDomain],
  )
  const controller = useMemo(() => createThemeController(options), [options])
  const [preferences, setPreferences] = useState(controller.readPreferences)
  const [custom, setCustom] = useState(controller.readCustomTheme)
  const [recentThemes, setRecentThemes] = useState(controller.readRecentCustomThemes)
  const [editor, setEditor] = useState<CustomTheme | null>(null)
  const openEditor = useRef(false)

  useEffect(() => {
    const dispose = initTheme(options)
    setPreferences(controller.readPreferences())
    setCustom(controller.readCustomTheme())
    setRecentThemes(controller.readRecentCustomThemes())
    return dispose
  }, [controller, options])

  const choosePreset = (palette: ThemePaletteId, origin: HTMLElement | MouseEvent | null = document.activeElement instanceof HTMLElement ? document.activeElement : null) => {
    runThemeTransition(() => {
      controller.applyPalette(palette)
      setCustom(null)
      setPreferences((current) => ({ ...current, palette }))
    }, origin)
  }
  const applyCustom = (theme: CustomTheme) => {
    runThemeTransition(() => {
      controller.applyCustomTheme(theme)
      setCustom(theme)
      setRecentThemes(controller.readRecentCustomThemes())
      setEditor(null)
    }, document.activeElement instanceof HTMLElement ? document.activeElement : null)
  }
  const SchemeIcon = schemeIcons[preferences.theme]
  return (
    <div className="flex flex-wrap items-center gap-1">
      <DropdownMenu
        align="end"
        onCloseAutoFocus={() => {
          if (!openEditor.current) return
          openEditor.current = false
          queueMicrotask(() => {
            const active = controller.readCustomTheme()
            const stored = controller.readPreferences()
            setCustom(active)
            setPreferences(stored)
            setRecentThemes(controller.readRecentCustomThemes())
            setEditor(active ?? { accent: controller.presetTokens(stored.palette, 'dark', stored.contrast).accent })
          })
        }}
        trigger={<IconButton label={t('palette')} icon={<Palette aria-hidden="true" className="size-4" />} />}
      >
        <DropdownMenuRadioGroup aria-label={t('palette')} value={custom ? '' : preferences.palette} onValueChange={(value) => choosePreset(value)}>
          {controller.palettePresets.map(({ id, label }) => <DropdownMenuRadioItem key={id} value={id}>{label}</DropdownMenuRadioItem>)}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => { openEditor.current = true }}>
          {t('customTheme')}
          {custom && <Check aria-hidden="true" className="ml-auto size-4" />}
        </DropdownMenuItem>
      </DropdownMenu>
      <DropdownMenu
        align="end"
        trigger={<IconButton label={t('themeMode')} icon={<SchemeIcon aria-hidden="true" className="size-4" />} />}
      >
        <DropdownMenuRadioGroup aria-label={t('themeMode')} value={preferences.theme} onValueChange={(value) => {
          const theme = value as ThemePreference
          runThemeTransition(() => {
            controller.applyTheme(theme)
            setPreferences((current) => ({ ...current, theme }))
          }, document.activeElement instanceof HTMLElement ? document.activeElement : null)
        }}>
          {schemes.map((scheme) => (
            <DropdownMenuRadioItem key={scheme} value={scheme}>{t(schemeLabels[scheme])}</DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuLabel id={contrastLabelId}>{t('themeContrast')}</DropdownMenuLabel>
        <DropdownMenuRadioGroup aria-labelledby={contrastLabelId} value={preferences.contrast} onValueChange={(value) => {
          const contrast = value as ThemeContrast
          runThemeTransition(() => {
            controller.applyContrast(contrast)
            setPreferences((current) => ({ ...current, contrast }))
          }, document.activeElement instanceof HTMLElement ? document.activeElement : null)
        }}>
          {themeContrasts.map((contrast) => (
            <DropdownMenuRadioItem key={contrast} value={contrast}>
              <span className="min-w-0 [overflow-wrap:anywhere]">{t(contrastLabels[contrast])}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenu>
      <Dialog
        open={editor !== null}
        title={t('customTheme')}
        onClose={() => setEditor(null)}
      >
        {editor && <Tabs
          label={t('palette')}
          defaultValue="custom"
          items={[{
            value: 'presets',
            label: t('themePresets'),
            content: <div className="flex flex-wrap gap-2 pt-4">{controller.palettePresets.map(({ id, label }) => (
              <Button key={id} variant="outline" aria-pressed={!custom && preferences.palette === id} onClick={(event) => {
                choosePreset(id, event.detail ? event.nativeEvent : event.currentTarget)
                setEditor(null)
              }}>{label}</Button>
            ))}</div>,
          }, {
            value: 'custom',
            label: t('customTheme'),
            content: <div className="pt-4">
              <CustomThemeEditor
                initialTheme={editor}
                contrast={preferences.contrast}
                recentThemes={recentThemes}
                activeTheme={custom}
                onApply={applyCustom}
                onSelectRecent={applyCustom}
                onRemoveRecent={theme => setRecentThemes(controller.removeRecentCustomTheme(theme))}
                onReset={() => {
                  choosePreset(preferences.palette)
                  setEditor(null)
                }}
              />
            </div>,
          }]}
        />}
      </Dialog>
    </div>
  )
}
