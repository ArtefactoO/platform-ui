// @vitest-environment-options {"url":"https://app.example.org/"}
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { afterEach, expect, it, vi } from 'vitest'
import { generateTheme, serializeTheme } from './custom-theme'
import { createThemeController } from './theme-controller'
import { palettes } from './tokens'

const script = readFileSync('packages/core/dist/theme-init.js', 'utf8')
const options = { themeStorageKey: 'app-theme', paletteStorageKey: 'app-palette', cookieDomain: 'example.org' }
const root = document.documentElement

function cookie(key: string, value: string, maxAge = '') {
  document.cookie = `${encodeURIComponent(key)}=${encodeURIComponent(value)}; Domain=example.org; Path=/; Secure${maxAge}`
}

function bootstrap(settings: Record<string, string> = {}, light = true) {
  const element = document.createElement('script')
  for (const [key, value] of Object.entries(settings)) element.setAttribute('data-' + key, value)
  vi.spyOn(document, 'currentScript', 'get').mockReturnValue(element)
  runInNewContext(script, {
    document, location, localStorage, window: { matchMedia: () => ({ matches: light }) },
  })
}

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
  for (const key of ['app-palette', 'app-theme', 'app-theme-contrast', 'app-theme-motion', 'app-motion', 'app-palette:custom', 'app-palette:custom:recent']) {
    cookie(key, '', '; Max-Age=0')
  }
  for (const name of root.getAttributeNames()) root.removeAttribute(name)
})

it.each(palettes.map(({ id }) => id))('paints the %s preset before React loads', palette => {
  localStorage.setItem('app-palette', palette)
  bootstrap()
  expect(root.dataset.palette ?? 'signal').toBe(palette)
  expect(root.dataset.theme).toBe('light')
})

it.each([
  ['light', false, 'light'],
  ['dark', true, 'dark'],
  ['system', true, 'light'],
  ['system', false, 'dark'],
] as const)('resolves %s with system light=%s', (theme, light, expected) => {
  localStorage.setItem('app-theme', theme)
  bootstrap({}, light)
  expect(root.dataset.theme).toBe(expected)
  expect(root.dataset.themePreference).toBe(theme)
})

it('shares validated cookie priority and paints custom tokens without changing recent presets', () => {
  const custom = { accent: '#7052a8', tintSurfaces: true }
  const recent = serializeTheme({ accent: 90 })
  cookie('app-palette', 'custom')
  cookie('app-palette:custom', serializeTheme(custom))
  cookie('app-palette:custom:recent', recent)
  cookie('app-theme', 'dark')
  cookie('app-theme-contrast', 'high')
  localStorage.setItem('app-theme', 'light')
  localStorage.setItem('app-palette', 'emerald')
  bootstrap({ 'cookie-domain': 'example.org' })
  expect(root.dataset.customTheme).toBe(serializeTheme(custom))
  expect(root.dataset.palette).toBe('custom')
  expect(root.style.getPropertyValue('--accent')).toBe(generateTheme({
    ...custom, contrast: 'high', mode: 'dark',
  }).accent)
  expect(createThemeController(options).readRecentCustomThemes().map(serializeTheme)).toEqual([recent])
  expect(localStorage.getItem('app-palette')).toBe('emerald')
})

it('ignores a corrupt custom cookie, bad storage and an invalid default palette', () => {
  cookie('app-palette', 'custom')
  cookie('app-palette:custom', 'url(data:bad)')
  cookie('app-theme', 'violet')
  localStorage.setItem('app-palette', 'violet')
  localStorage.setItem('app-theme', 'dark')
  localStorage.setItem('app-theme-contrast', 'invalid')
  bootstrap({ 'cookie-domain': 'example.org', 'default-palette': 'invalid' })
  expect(root.dataset.palette).toBe('violet')
  expect(root.dataset.theme).toBe('dark')
  expect(root.dataset.contrast).toBe('balanced')
  expect(root.style.getPropertyValue('--accent')).toBe('')
})

it('restores motion before React, preferring a valid shared cookie over stale local storage', () => {
  const controller = createThemeController({ ...options, motionStorageKey: 'app-motion' })
  expect(controller.readPreferences().motion).toBe('system')
  controller.applyMotion('on')
  expect(root.dataset.motion).toBe('full')
  expect(localStorage.getItem('app-motion')).toBe('on')
  expect(document.cookie).toContain('app-motion=on')

  localStorage.setItem('app-motion', 'off')
  bootstrap({ 'motion-key': 'app-motion', 'cookie-domain': 'example.org' })
  expect(root.dataset.motion).toBe('full')
  expect(localStorage.getItem('app-motion')).toBe('off')

  cookie('app-motion', 'invalid')
  bootstrap({ 'motion-key': 'app-motion', 'cookie-domain': 'example.org' })
  expect(root.dataset.motion).toBe('reduced')
  controller.applyMotion('system')
  expect(root).not.toHaveAttribute('data-motion')
})

it('applies configured presets on first paint and restores the selected preset without creating recents', () => {
  const tokens = {
    soft: { light: {}, dark: {} }, balanced: { light: { accent: '#725591' }, dark: { accent: '#c4a3e8' } },
    high: { light: {}, dark: { accent: '#ddc0fb' } },
  }
  const customPalettes = [{ id: 'mist', label: 'Mist', tokens }, { id: 'bloom', label: 'Bloom', accent: '#9860a8' }]
  const settings = { 'default-palette': 'mist', 'custom-palettes': JSON.stringify(customPalettes), 'cookie-domain': 'example.org' }
  bootstrap(settings)
  expect(root.dataset.palette).toBe('mist')
  expect(root.style.getPropertyValue('--accent')).toBe('#725591')
  expect(localStorage.getItem('app-palette')).toBeNull()

  const controller = createThemeController({ ...options, customPalettes, defaultPalette: 'mist' })
  controller.applyPalette('bloom')
  controller.applyTheme('dark')
  expect(root.style.getPropertyValue('--accent')).toBe(generateTheme({ accent: '#9860a8', mode: 'dark' }).accent)
  expect(localStorage.getItem('app-palette')).toBe('bloom')
  expect(document.cookie).toContain('app-palette=bloom')
  expect(controller.readRecentCustomThemes()).toEqual([])
  localStorage.setItem('app-palette', 'mist')
  root.removeAttribute('style')
  bootstrap(settings)
  expect(root.dataset.palette).toBe('bloom')
  expect(controller.readPreferences().palette).toBe('bloom')

  controller.applyPalette('mist')
  controller.applyContrast('high')
  expect(root.style.getPropertyValue('--accent')).toBe('#ddc0fb')
  controller.applyPalette('signal')
  expect(root.style.getPropertyValue('--accent')).toBe('')
})
