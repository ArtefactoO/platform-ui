import {
  DEFAULT_CONTRAST, DEFAULT_PALETTE, chartTokensFor, palettes, themeContrasts, themeTokensByContrast,
  type PaletteId, type ThemeContrast, type ThemeMode, type ThemePreference,
} from './tokens'
import { generateTheme, parseTheme, serializeTheme, type CustomTheme } from './custom-theme'
import { readPreferenceCookie, writePreferenceCookie } from './preference-cookie'

export type MotionPreference = 'system' | 'on' | 'off'

export type ThemePaletteId = PaletteId | (string & {})
type PaletteTokens = Record<keyof ReturnType<typeof generateTheme>, string>
export type ThemePaletteMatrix = Readonly<Record<ThemeContrast, Readonly<Record<ThemeMode, Readonly<Partial<PaletteTokens>>>>>>

export interface CustomPalette {
  id: string
  label: string
  accent?: string
  tintSurfaces?: boolean
  tokens?: ThemePaletteMatrix
}

type CustomPalettes = readonly CustomPalette[] | undefined
type CustomPaletteId<TCustom extends CustomPalettes> = TCustom extends readonly CustomPalette[] ? TCustom[number]['id'] : never

export interface ThemeControllerOptions<TCustom extends CustomPalettes = undefined> {
  paletteStorageKey: string
  themeStorageKey: string
  contrastStorageKey?: string
  motionStorageKey?: string
  defaultPalette?: PaletteId | NoInfer<CustomPaletteId<TCustom>>
  customPalettes?: TCustom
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

function paintTokens(root: HTMLElement, tokens: PaletteTokens) {
  for (const [name, value] of Object.entries(tokens)) {
    root.style.setProperty(`--${name}`, value)
  }
}

function rootThemeTokens() {
  const base = themeTokensByContrast.balanced.signal.dark
  return { ...base, ...chartTokensFor(base, 'dark', DEFAULT_CONTRAST) }
}

const MAX_RECENT_CUSTOM_THEMES = 3

function themeController({
  paletteStorageKey,
  themeStorageKey,
  contrastStorageKey = `${themeStorageKey}-contrast`,
  motionStorageKey = `${themeStorageKey}-motion`,
  defaultPalette,
  customPalettes = [],
  customThemeStorageKey = `${paletteStorageKey}:custom`,
  recentCustomThemesStorageKey = `${customThemeStorageKey}:recent`,
  cookieDomain,
}: ThemeControllerOptions<CustomPalettes>, persistChanges = true) {
  const presets = new Map<string, CustomPalette>()
  for (const preset of customPalettes) {
    if (typeof preset?.id !== 'string' || typeof preset.label !== 'string' ||
      !preset.id.trim() || preset.id === 'custom' || findPalette(preset.id) || presets.has(preset.id)) continue
    presets.set(preset.id, preset)
  }
  const resolvePalette = (id: string | null | undefined) => findPalette(id) ?? (id != null && presets.has(id) ? id : undefined)
  const fallbackPalette = resolvePalette(defaultPalette) ?? DEFAULT_PALETTE

  function presetTokens(id: ThemePaletteId, mode: ThemeMode, contrast: ThemeContrast): PaletteTokens {
    const preset = presets.get(id)
    const baseId = findPalette(id) ?? DEFAULT_PALETTE
    const base = themeTokensByContrast[contrast][baseId][mode]
    const accent = preset?.accent
    const generated: PaletteTokens = typeof accent === 'string' && /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(accent.trim())
      ? generateTheme({ accent, tintSurfaces: preset?.tintSurfaces, mode, contrast })
      : { ...base, ...chartTokensFor(base, mode, contrast, baseId) }
    const overrides = preset?.tokens?.[contrast]?.[mode]
    for (const name of Object.keys(generated) as (keyof PaletteTokens)[]) {
      const value = overrides?.[name]
      if (typeof value === 'string' && value.trim()) generated[name] = value
    }
    return generated
  }

  function repaint(root: HTMLElement) {
    const mode = currentTheme()
    const contrast = resolveContrast(root.dataset.contrast)
    const custom = parseTheme(root.dataset.customTheme ?? '')
    if (custom) paintTokens(root, generateTheme({ ...custom, mode, contrast }))
    else if (root.dataset.palette && presets.has(root.dataset.palette)) {
      paintTokens(root, presetTokens(root.dataset.palette, mode, contrast))
    }
  }

  const readCookie = (key: string) => readPreferenceCookie(key, cookieDomain)

  function readLocal(key: string) {
    try { return localStorage.getItem(key) } catch { return null }
  }

  function readPalette(source: (key: string) => string | null) {
    const value = source(paletteStorageKey)
    return value === 'custom' ? parseTheme(source(customThemeStorageKey) ?? '') : resolvePalette(value)
  }

  function readStoredPalette() {
    return readPalette(readCookie) ?? readPalette(readLocal) ?? fallbackPalette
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
    palettePresets: [...palettes, ...presets.values()] as readonly { id: ThemePaletteId; label: string }[],
    presetTokens,
    readPreferences(): { palette: ThemePaletteId; theme: ThemePreference; contrast: ThemeContrast; motion: MotionPreference } {
      const palette = readStoredPalette()
      const cookieContrast = readCookie(contrastStorageKey)
      const contrast = themeContrasts.find(level => level === cookieContrast)
      return {
        palette: typeof palette === 'string' ? palette : fallbackPalette,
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
      const palette = resolvePalette(id) ?? fallbackPalette
      if (root.dataset.customTheme !== undefined || root.hasAttribute('data-custom-palette')) {
        delete root.dataset.customTheme
        delete root.dataset.customPalette
        for (const key of Object.keys(rootThemeTokens())) root.style.removeProperty(`--${key}`)
      }
      if (palette === DEFAULT_PALETTE) delete root.dataset.palette
      else root.dataset.palette = palette
      if (presets.has(palette)) {
        root.dataset.customPalette = ''
        repaint(root)
      }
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
      delete root.dataset.customPalette
      root.dataset.customTheme = serialized
      root.dataset.palette = 'custom'
      repaint(root)
      persist(customThemeStorageKey, serialized)
      persist(paletteStorageKey, 'custom')
      if (recordRecent) persistRecent([theme, ...removeRecentMatch(serialized)].slice(0, MAX_RECENT_CUSTOM_THEMES))
    },
    applyTheme(mode: ThemePreference): void {
      const root = document.documentElement
      const resolved = mode === 'system' ? systemTheme() : mode
      root.dataset.theme = resolved
      root.dataset.themePreference = mode
      repaint(root)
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
      repaint(root)
      persist(contrastStorageKey, contrast)
    },
  }
}

type ThemeController = ReturnType<typeof themeController>
type TypedThemeController<TCustom extends CustomPalettes> = Omit<ThemeController, 'readPreferences'> & {
  readPreferences(): ReturnType<ThemeController['readPreferences']> & { palette: PaletteId | CustomPaletteId<TCustom> }
}

export function createThemeController<const TCustom extends CustomPalettes = undefined>(
  options: ThemeControllerOptions<TCustom>,
): TypedThemeController<TCustom>
export function createThemeController(options: ThemeControllerOptions<CustomPalettes>): ThemeController {
  return themeController(options, true)
}

export function applyStoredTheme(options: ThemeControllerOptions<CustomPalettes>, persistChanges: boolean) {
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
export function initTheme(options: ThemeControllerOptions<CustomPalettes>): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return () => {}
  const controller = applyStoredTheme(options, true)

  const media = window.matchMedia?.('(prefers-color-scheme: light)')
  const onChange = () => {
    if (document.documentElement.dataset.themePreference === 'system') controller.applyTheme('system')
  }
  media?.addEventListener('change', onChange)
  return () => media?.removeEventListener('change', onChange)
}
