import { createI18n, uiMessages, useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { TimezoneProvider, type TimezoneProviderProps } from '@sintezza/platform-ui-core/timezone'
import { I18nProvider } from 'react-aria'
import { useLayoutEffect, type ComponentType, type ReactNode } from 'react'
import { HotkeyRegistryProvider } from './hotkey-registry'
import { initTheme, type ThemeControllerOptions } from './theme'

const { Provider: DefaultI18n } = createI18n(uiMessages, {
  storageKey: 'platform-ui-language',
  languages: ['ru', 'en', 'uz'],
})
const defaultTheme = { themeStorageKey: 'platform-ui-theme', paletteStorageKey: 'platform-ui-palette' }
const defaultTimezone = { storageKey: 'platform-ui-timezone' }
const exitInteractionEvents = [
  'keydown', 'keyup', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click',
] as const

export function useHeroUIExitGuard() {
  useLayoutEffect(() => {
    const blockExitInteraction = (event: Event) => {
      if (!event.composedPath().some(node => node instanceof Element && node.hasAttribute('data-exiting'))) return
      event.preventDefault()
      event.stopImmediatePropagation()
    }

    // Keep focus restoration and the exit animation in React Aria.
    for (const type of exitInteractionEvents) {
      window.addEventListener(type, blockExitInteraction, { capture: true, passive: false })
    }
    return () => {
      for (const type of exitInteractionEvents) window.removeEventListener(type, blockExitInteraction, true)
    }
  }, [])
}

export interface PlatformProviderProps {
  children: ReactNode
  theme?: ThemeControllerOptions<readonly import('@sintezza/platform-ui-core').CustomPalette[] | undefined>
  timezone?: Omit<TimezoneProviderProps, 'children'>
  i18nProvider?: ComponentType<{ children: ReactNode }>
}

function HeroLocale({ children }: { children: ReactNode }) {
  const { locale } = useUIStrings()
  return <I18nProvider locale={locale}>{children}</I18nProvider>
}

export function PlatformProvider({
  children, theme = defaultTheme, timezone = defaultTimezone, i18nProvider: Localization = DefaultI18n,
}: PlatformProviderProps) {
  useHeroUIExitGuard()
  useLayoutEffect(() => initTheme(theme), [theme])
  return (
    <Localization>
      <HeroLocale>
        <TimezoneProvider {...timezone}>
          <HotkeyRegistryProvider>{children}</HotkeyRegistryProvider>
        </TimezoneProvider>
      </HeroLocale>
    </Localization>
  )
}
