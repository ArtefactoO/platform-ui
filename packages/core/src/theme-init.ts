import { applyStoredTheme, type CustomPalette } from './theme-controller'

const script = document.currentScript
const setting = (name: string) => script?.getAttribute('data-' + name) || undefined

let customPalettes: CustomPalette[] = []
try {
  const configured: unknown = JSON.parse(setting('custom-palettes') ?? '[]')
  if (Array.isArray(configured)) customPalettes = configured
} catch { /* Invalid optional palette config falls back to the built-in presets. */ }

applyStoredTheme({
  themeStorageKey: setting('theme-key') ?? 'app-theme',
  paletteStorageKey: setting('palette-key') ?? 'app-palette',
  contrastStorageKey: setting('contrast-key'),
  motionStorageKey: setting('motion-key'),
  customThemeStorageKey: setting('custom-theme-key'),
  cookieDomain: setting('cookie-domain'),
  defaultPalette: setting('default-palette'),
  customPalettes,
}, false)
