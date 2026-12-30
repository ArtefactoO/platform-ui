import { DEFAULT_CONTRAST, chartTokensFor, themeTokensByContrast, type ThemeContrast, type ThemeMode } from './tokens'

export interface CustomTheme {
  accent: number | string
  tintSurfaces?: boolean
}

type Color = [number, number, number]
type GeneratedTokens = Record<keyof typeof themeTokensByContrast.soft.signal.dark, string>

const softSurfaceLightness = {
  dark: { bg: .247, panel: .274, panel2: .299, hover: .321, selected: .339, line: .306 },
  light: { bg: .925, panel: .974, panel2: .949, hover: .933, selected: .912, line: .868 },
} as const

function linearize(channel: number) {
  return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4
}

function rgb(hex: string): Color {
  return [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255) as Color
}

function luminance(color: Color) {
  const [r, g, b] = color.map(linearize)
  return .2126 * r + .7152 * g + .0722 * b
}

function contrast(ink: Color, fill: Color) {
  const [a, b] = [luminance(ink), luminance(fill)].sort((first, second) => first - second)
  return (b + .05) / (a + .05)
}

export const customThemeSwatches = [
  '#E08A4B', '#3B82F6', '#10B981', '#8B5CF6', '#EC4899', '#EF4444', '#14B8A6', '#EAB308',
] as const

function normalizeAccent(value: CustomTheme['accent']) {
  if (typeof value === 'number' && Number.isFinite(value)) return ((value % 360) + 360) % 360
  if (typeof value === 'string') {
    const hex = value.trim().toLowerCase()
    if (/^#[0-9a-f]{6}$/.test(hex)) return hex
    if (/^#[0-9a-f]{3}$/.test(hex)) return '#' + [...hex.slice(1)].map((digit) => digit + digit).join('')
  }
  throw new RangeError('Accent must be a finite hue or a hex color')
}

function oklab(hex: string): Color {
  const [r, g, b] = rgb(hex).map(linearize)
  // Linear sRGB → LMS → OKLab.
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b)
  const m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b)
  const s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b)
  return [
    .2104542553 * l + .793617785 * m - .0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + .4505937099 * s,
    .0259040371 * l + .7827717662 * m - .808675766 * s,
  ]
}

function accentChromaHue(accent: number | string): [number, number] {
  if (typeof accent === 'number') return [.14, accent]
  const [, a, b] = oklab(accent)
  return [Math.min(.18, Math.hypot(a, b)), Math.atan2(b, a) * 180 / Math.PI]
}

function linearSrgb(lightness: number, chroma: number, hue: number): Color {
  const radians = hue * Math.PI / 180
  const a = chroma * Math.cos(radians)
  const b = chroma * Math.sin(radians)
  const l = (lightness + .3963377774 * a + .2158037573 * b) ** 3
  const m = (lightness - .1055613458 * a - .0638541728 * b) ** 3
  const s = (lightness - .0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + .2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s,
    -.0041960863 * l - .7034186147 * m + 1.707614701 * s,
  ]
}

function hexFromOklch(lightness: number, chroma: number, hue: number) {
  let channels = linearSrgb(lightness, chroma, hue)
  let low = 0
  let high = chroma
  if (channels.some((channel) => channel < 0 || channel > 1)) {
    // Reduce chroma within the sRGB gamut without moving the surface lightness.
    for (let step = 0; step < 14; step++) {
      const mid = (low + high) / 2
      const candidate = linearSrgb(lightness, mid, hue)
      if (candidate.every((channel) => channel >= 0 && channel <= 1)) low = mid
      else high = mid
    }
    channels = linearSrgb(lightness, low, hue)
  }
  return '#' + channels.map((channel) => {
    const value = channel <= .0031308 ? channel * 12.92 : 1.055 * channel ** (1 / 2.4) - .055
    return Math.round(Math.max(0, Math.min(1, value)) * 255).toString(16).padStart(2, '0')
  }).join('')
}

export function generateTheme({
  accent, tintSurfaces = false, mode, contrast: level = DEFAULT_CONTRAST,
}: CustomTheme & { mode: ThemeMode; contrast?: ThemeContrast }) {
  const base = themeTokensByContrast[level].signal[mode]
  const [chroma, hue] = accentChromaHue(normalizeAccent(accent))
  const dark = mode === 'dark'
  const tone = (lightness: number, colorChroma = chroma) => hexFromOklch(lightness, colorChroma, hue)
  const tokens: GeneratedTokens = { ...base }
  const surfaces = ['bg', 'panel', 'panel2', 'hover', 'selected', 'line', 'line-strong'] as const
  const softLightness = { ...softSurfaceLightness[mode], 'line-strong': dark ? .555 : .632 }
  for (const key of surfaces) {
    if (level !== 'soft' && !tintSurfaces) continue
    const lightness = level === 'soft' ? softLightness[key] : oklab(base[key])[0]
    const tint = tintSurfaces ? Math.min(key === 'line-strong' ? .024 : .016, chroma) : 0
    tokens[key] = tone(lightness, tint)
  }
  const neutralInk = dark ? '#14191d' : '#f9fbfa'
  const buttonFill = (start: number, fallback: string) => {
    for (let step = 0; step < 12; step++) {
      const color = tone(start + step * (dark ? .012 : -.012))
      if (contrast(rgb(neutralInk), rgb(color)) >= 4.5) return color
    }
    return fallback
  }
  tokens.accent = buttonFill(dark ? .755 : .465, base.accent)
  tokens['accent-hover'] = buttonFill(dark ? .809 : .412, base['accent-hover'])
  tokens['accent-ink'] = neutralInk
  const backgrounds = [tokens.bg, tokens.panel, tokens.panel2, tokens.hover, tokens.selected].map(rgb)
  const accentColor = rgb(tokens.accent)
  const fills = backgrounds.map((background) => background.map((channel, i) => (Math.round((channel * .89 + accentColor[i] * .11) * 255) / 255)) as Color)
  const passes = (ink: string) => [...backgrounds, ...fills].every((fill) => contrast(rgb(ink), fill) >= 4.5)
  let textLightness = dark ? .79 : .45
  for (let attempt = 0; attempt < 12; attempt++) {
    const ink = tone(textLightness)
    if (passes(ink)) {
      tokens['accent-text'] = ink
      tokens.focus = ink
      return { ...tokens, ...chartTokensFor(tokens, mode, level) }
    }
    textLightness += dark ? .016 : -.016
  }
  tokens['accent-text'] = dark ? '#f5f8fa' : '#161c20'
  tokens.focus = tokens['accent-text']
  return { ...tokens, ...chartTokensFor(tokens, mode, level) }
}

export function serializeTheme(theme: CustomTheme): string {
  return `pui1:${normalizeAccent(theme.accent)}:${theme.tintSurfaces ? 1 : 0}`
}

export function parseTheme(text: string): CustomTheme | null {
  if (text.length > 64) return null
  const match = /^pui1:(#[0-9a-f]{6}|\d{1,3}(?:\.\d+)?(?:e-\d{1,3})?):([01])$/i.exec(text.trim())
  if (!match) return null
  const accent = match[1].startsWith('#') ? match[1].toLowerCase() : Number(match[1])
  if (typeof accent === 'number' && (!Number.isFinite(accent) || accent >= 360)) return null
  return { accent, tintSurfaces: match[2] === '1' }
}
