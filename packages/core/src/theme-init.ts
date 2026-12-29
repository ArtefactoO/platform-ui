import { palettes } from './tokens'
import { applyStoredTheme } from './theme-controller'

const script = document.currentScript
const setting = (name: string) => script?.getAttribute('data-' + name) || undefined

applyStoredTheme({
  themeStorageKey: setting('theme-key') ?? 'app-theme',
  paletteStorageKey: setting('palette-key') ?? 'app-palette',
  contrastStorageKey: setting('contrast-key'),
  motionStorageKey: setting('motion-key'),
  customThemeStorageKey: setting('custom-theme-key'),
  cookieDomain: setting('cookie-domain'),
  defaultPalette: palettes.find(({ id }) => id === setting('default-palette'))?.id,
}, false)
