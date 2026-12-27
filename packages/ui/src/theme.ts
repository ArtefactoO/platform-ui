import { flushSync } from 'react-dom'
import {
  DEFAULT_CONTRAST, DEFAULT_PALETTE, generateTheme, palettes, parseTheme, serializeTheme, themeContrasts, themeTokens,
  type CustomTheme, type PaletteId, type ThemeContrast, type ThemeMode, type ThemePreference,
} from '@sintezza/platform-ui-core'

export { DEFAULT_CONTRAST, DEFAULT_PALETTE, themeContrasts } from '@sintezza/platform-ui-core'
export type { ThemeContrast, ThemeMode, ThemePreference } from '@sintezza/platform-ui-core'

export interface Palette {
  id: PaletteId
  swatch: string
}

export const PALETTES: readonly Palette[] = palettes.map(({ id }) => ({
  id,
  swatch: themeTokens[id].dark.accent,
}))

export interface ThemeControllerOptions {
  paletteStorageKey: string
  themeStorageKey: string
  contrastStorageKey?: string
  defaultPalette?: PaletteId
  customThemeStorageKey?: string
  recentCustomThemesStorageKey?: string
  cookieDomain?: string
}

function findPalette(id: string | null | undefined): PaletteId | undefined {
  return PALETTES.find((palette) => palette.id === id)?.id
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

export function createThemeController({
  paletteStorageKey,
  themeStorageKey,
  contrastStorageKey = `${themeStorageKey}-contrast`,
  defaultPalette = DEFAULT_PALETTE,
  customThemeStorageKey = `${paletteStorageKey}:custom`,
  recentCustomThemesStorageKey = `${customThemeStorageKey}:recent`,
  cookieDomain,
}: ThemeControllerOptions) {
  const domain = cookieDomain?.replace(/^\./, '').toLowerCase()
  const host = typeof location === 'undefined' ? '' : location.hostname
  const canUseCookie = Boolean(domain && /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(domain)
    && (host === domain || host.endsWith('.' + domain)))

  function readCookie(key: string) {
    if (!canUseCookie) return null
    try {
      const prefix = encodeURIComponent(key) + '='
      const cookie = document.cookie.split(';').map((part) => part.trim()).find((part) => part.startsWith(prefix))
      return cookie === undefined ? null : decodeURIComponent(cookie.slice(prefix.length))
    } catch {
      return null
    }
  }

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

  function persist(key: string, value: string) {
    try { localStorage.setItem(key, value) } catch { /* Storage is optional. */ }
    if (canUseCookie) {
      try {
        const secure = location.protocol === 'https:' ? '; Secure' : ''
        document.cookie = `${encodeURIComponent(key)}=${encodeURIComponent(value)}; Domain=${domain}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`
      } catch { /* The same preference is available through local storage. */ }
    }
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
    readPreferences(): { palette: PaletteId; theme: ThemePreference; contrast: ThemeContrast } {
      const palette = readStoredPalette()
      const cookieContrast = readCookie(contrastStorageKey)
      const contrast = themeContrasts.find(level => level === cookieContrast)
      return {
        palette: typeof palette === 'string' ? palette : defaultPalette,
        theme: readTheme(readCookie(themeStorageKey)) ?? readTheme(readLocal(themeStorageKey)) ?? 'system',
        contrast: contrast ?? resolveContrast(readLocal(contrastStorageKey)),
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
        for (const key of Object.keys(themeTokens.signal.dark)) root.style.removeProperty(`--${key}`)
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
    applyContrast(contrast: ThemeContrast): void {
      const root = document.documentElement
      root.dataset.contrast = contrast
      repaintCustomTheme(root)
      persist(contrastStorageKey, contrast)
    },
  }
}

/** Apply preferences synchronously and return a disposer for the system change listener. */
export function initTheme(options: ThemeControllerOptions): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return () => {}
  const controller = createThemeController(options)
  const { palette, theme, contrast } = controller.readPreferences()
  const custom = controller.readCustomTheme()
  controller.applyTheme(theme)
  controller.applyContrast(contrast)
  if (custom) controller.applyCustomTheme(custom, { recordRecent: false })
  else controller.applyPalette(palette)

  const media = window.matchMedia?.('(prefers-color-scheme: light)')
  const onChange = () => {
    if (document.documentElement.dataset.themePreference === 'system') controller.applyTheme('system')
  }
  media?.addEventListener('change', onChange)
  return () => media?.removeEventListener('change', onChange)
}

export { syncThemedFavicon, useThemedFavicon, type UseThemedFaviconOptions } from './themed-favicon'
export type { BrandGlowConfig } from './themed-brand-renderer'

type ThemeTransitionOrigin = { x: number; y: number } | MouseEvent | HTMLElement | null

let activeThemeTransition: ViewTransition | undefined

export function runThemeTransition(apply: () => void, origin?: ThemeTransitionOrigin): void {
  if (
    typeof document === 'undefined' ||
    typeof document.startViewTransition !== 'function' ||
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  ) {
    apply()
    return
  }

  const root = document.documentElement
  const { clientWidth: width, clientHeight: height } = root
  const anchor = origin instanceof HTMLElement
    ? origin
    : origin instanceof MouseEvent && origin.detail === 0 && origin.currentTarget instanceof HTMLElement
      ? origin.currentTarget
      : null
  const bounds = anchor?.getBoundingClientRect()
  const x = bounds ? bounds.left + bounds.width / 2 : origin && 'x' in origin ? origin.x : width / 2
  const y = bounds ? bounds.top + bounds.height / 2 : origin && 'y' in origin ? origin.y : height / 2
  const radius = Math.hypot(Math.max(x, width - x), Math.max(y, height - y))

  activeThemeTransition?.skipTransition()
  root.dataset.uiThemeTransition = ''
  const transition = document.startViewTransition(() => flushSync(apply))
  activeThemeTransition = transition

  void transition.ready.then(() => {
    root.animate(
      { clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + radius + 'px at ' + x + 'px ' + y + 'px)'] },
      { duration: 650, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' },
    )
  }).catch(() => {
    // The browser can skip snapshots when the document is hidden or resized.
  })

  const clear = () => {
    if (activeThemeTransition !== transition) return
    delete root.dataset.uiThemeTransition
    activeThemeTransition = undefined
  }
  void transition.finished.then(clear, clear)
}
