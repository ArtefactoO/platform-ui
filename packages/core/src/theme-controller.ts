import {
  DEFAULT_CONTRAST, DEFAULT_PALETTE, chartTokensFor, palettes, themeContrasts, themeTokens,
  type PaletteId, type ThemeContrast, type ThemeMode, type ThemePreference,
} from './tokens'
import { generateTheme, parseTheme, serializeTheme, type CustomTheme } from './custom-theme'
import { readPreferenceCookie, writePreferenceCookie } from './preference-cookie'

export type MotionPreference = 'system' | 'on' | 'off'

export interface ThemeControllerOptions {
  paletteStorageKey: string
  themeStorageKey: string
  contrastStorageKey?: string
  motionStorageKey?: string
  defaultPalette?: PaletteId
  customThemeStorageKey?: string
  recentCustomThemesStorageKey?: string
  cookieDomain?: string
}

function findPalette(id: string | null | undefined): PaletteId | undefined {
  return palettes.find((palette) => palette.id === id)?.id
}

export function currentPalette(): PaletteId {
  return findPalette(document.documentElement.dataset.palette) ?? DEFAULT_PALETTE
}

export function systemTheme(): ThemeMode {
  return typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: light)').matches
    ? 'light'
    : 'dark'
}

export function currentTheme(): ThemeMode {
  const value = document.documentElement.dataset.theme
  return value === 'light' || value === 'dark' ? value : systemTheme()
}

function resolveContrast(value: string | null | undefined): ThemeContrast {
  return themeContrasts.find(level => level === value) ?? DEFAULT_CONTRAST
}

function paintCustomTheme(root: HTMLElement, theme: CustomTheme) {
  const tokens = generateTheme({ ...theme, mode: currentTheme(), contrast: resolveContrast(root.dataset.contrast) })
  for (const [name, value] of Object.entries(tokens)) {
    root.style.setProperty(`--${name}`, value)
  }
}

function repaintCustomTheme(root: HTMLElement) {
  const custom = parseTheme(root.dataset.customTheme ?? '')
  if (custom) paintCustomTheme(root, custom)
}

const MAX_RECENT_CUSTOM_THEMES = 3

function themeController({
  paletteStorageKey,
  themeStorageKey,
  contrastStorageKey = `${themeStorageKey}-contrast`,
  motionStorageKey = `${themeStorageKey}-motion`,
  defaultPalette = DEFAULT_PALETTE,
  customThemeStorageKey = `${paletteStorageKey}:custom`,
  recentCustomThemesStorageKey = `${customThemeStorageKey}:recent`,
  cookieDomain,
}: ThemeControllerOptions, persistChanges = true) {
  const readCookie = (key: string) => readPreferenceCookie(key, cookieDomain)

  function readLocal(key: string) {
    try { return localStorage.getItem(key) } catch { return null }
  }

  function readPalette(source: (key: string) => string | null) {
    const value = source(paletteStorageKey)
    return value === 'custom' ? parseTheme(source(customThemeStorageKey) ?? '') : findPalette(value)
  }

  function readStoredPalette() {
    return readPalette(readCookie) ?? readPalette(readLocal) ?? defaultPalette
  }

  function readTheme(value: string | null): ThemePreference | undefined {
    return value === 'dark' || value === 'light' || value === 'system' ? value : undefined
  }

  function readMotion(value: string | null): MotionPreference | undefined {
    return value === 'on' || value === 'off' || value === 'system' ? value : undefined
  }

  function persist(key: string, value: string) {
    if (!persistChanges) return
    try { localStorage.setItem(key, value) } catch { /* Storage is optional. */ }
    writePreferenceCookie(key, value, cookieDomain)
  }

  function readRecentCustomThemes(): CustomTheme[] {
    const stored = readCookie(recentCustomThemesStorageKey) ?? readLocal(recentCustomThemesStorageKey) ?? ''
    const themes = new Map<string, CustomTheme>()
    for (const entry of stored.split(',')) {
      const theme = parseTheme(entry)
      if (theme) themes.set(serializeTheme(theme), theme)
      if (themes.size === MAX_RECENT_CUSTOM_THEMES) break
    }
    return [...themes.values()]
  }

  function removeRecentMatch(serialized: string) {
    return readRecentCustomThemes().filter(theme => serializeTheme(theme) !== serialized)
  }

  function persistRecent(themes: CustomTheme[]) {
    persist(recentCustomThemesStorageKey, themes.map(serializeTheme).join(','))
  }

  return {
    readPreferences(): { palette: PaletteId; theme: ThemePreference; contrast: ThemeContrast; motion: MotionPreference } {
      const palette = readStoredPalette()
      const cookieContrast = readCookie(contrastStorageKey)
      const contrast = themeContrasts.find(level => level === cookieContrast)
      return {
        palette: typeof palette === 'string' ? palette : defaultPalette,
        theme: readTheme(readCookie(themeStorageKey)) ?? readTheme(readLocal(themeStorageKey)) ?? 'system',
        contrast: contrast ?? resolveContrast(readLocal(contrastStorageKey)),
        motion: readMotion(readCookie(motionStorageKey)) ?? readMotion(readLocal(motionStorageKey)) ?? 'system',
      }
    },
    readCustomTheme(): CustomTheme | null {
      const palette = readStoredPalette()
      return typeof palette === 'string' ? null : palette
    },
    applyPalette(id: string): void {
      const root = document.documentElement
      const palette = findPalette(id) ?? defaultPalette
      if (root.dataset.customTheme !== undefined) {
        delete root.dataset.customTheme
        const base = themeTokens.signal.dark
        const charts = chartTokensFor(base, 'dark', DEFAULT_CONTRAST)
        for (const key of Object.keys({ ...base, ...charts })) root.style.removeProperty(`--${key}`)
      }
      if (palette === DEFAULT_PALETTE) delete root.dataset.palette
      else root.dataset.palette = palette
      persist(paletteStorageKey, palette)
    },
    readRecentCustomThemes,
    removeRecentCustomTheme(theme: CustomTheme): CustomTheme[] {
      const themes = removeRecentMatch(serializeTheme(theme))
      persistRecent(themes)
      return themes
    },
    applyCustomTheme(theme: CustomTheme, { recordRecent = true } = {}): void {
      const root = document.documentElement
      const serialized = serializeTheme(theme)
      paintCustomTheme(root, theme)
      root.dataset.customTheme = serialized
      root.dataset.palette = 'custom'
      persist(customThemeStorageKey, serialized)
      persist(paletteStorageKey, 'custom')
      if (recordRecent) persistRecent([theme, ...removeRecentMatch(serialized)].slice(0, MAX_RECENT_CUSTOM_THEMES))
    },
    applyTheme(mode: ThemePreference): void {
      const root = document.documentElement
      const resolved = mode === 'system' ? systemTheme() : mode
      root.dataset.theme = resolved
      root.dataset.themePreference = mode
      repaintCustomTheme(root)
      persist(themeStorageKey, mode)
    },
    applyMotion(preference: MotionPreference): void {
      const root = document.documentElement
      if (preference === 'system') delete root.dataset.motion
      else root.dataset.motion = preference === 'on' ? 'full' : 'reduced'
      persist(motionStorageKey, preference)
    },
    applyContrast(contrast: ThemeContrast): void {
      const root = document.documentElement
      root.dataset.contrast = contrast
      repaintCustomTheme(root)
      persist(contrastStorageKey, contrast)
    },
  }
}

export function createThemeController(options: ThemeControllerOptions) {
  return themeController(options, true)
}

export function applyStoredTheme(options: ThemeControllerOptions, persistChanges: boolean) {
  const controller = themeController(options, persistChanges)
  const { palette, theme, contrast, motion } = controller.readPreferences()
  const custom = controller.readCustomTheme()
  controller.applyTheme(theme)
  controller.applyContrast(contrast)
  controller.applyMotion(motion)
  if (custom) controller.applyCustomTheme(custom, { recordRecent: false })
  else controller.applyPalette(palette)
  return controller
}

/** Apply preferences synchronously and return a disposer for the system change listener. */
export function initTheme(options: ThemeControllerOptions): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return () => {}
  const controller = applyStoredTheme(options, true)

  const media = window.matchMedia?.('(prefers-color-scheme: light)')
  const onChange = () => {
    if (document.documentElement.dataset.themePreference === 'system') controller.applyTheme('system')
  }
  media?.addEventListener('change', onChange)
  return () => media?.removeEventListener('change', onChange)
}
