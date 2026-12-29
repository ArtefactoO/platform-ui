// @vitest-environment-options {"url":"https://console.example.internal"}
import { generateTheme } from '@sintezza/platform-ui-core'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createThemeController, currentPalette, initTheme } from './theme'

const storage = { paletteStorageKey: 'fixture-palette', themeStorageKey: 'fixture-theme' }

describe('application-owned theme persistence', () => {
  beforeEach(() => {
    localStorage.clear()
    delete document.documentElement.dataset.palette
    delete document.documentElement.dataset.theme
    delete document.documentElement.dataset.contrast
  })

  it('stores choices only in the namespace supplied by the host', () => {
    const theme = createThemeController(storage)
    theme.applyPalette('orange')
    theme.applyTheme('light')

    expect(document.documentElement.dataset.palette).toBe('orange')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(localStorage.getItem('fixture-palette')).toBe('orange')
    expect(localStorage.getItem('fixture-theme')).toBe('light')
    expect(localStorage.length).toBe(2)
  })

  it('uses the app default for an empty or invalid preference and respects a saved palette', () => {
    expect(createThemeController(storage).readPreferences().palette).toBe('signal')
    const theme = createThemeController({ ...storage, defaultPalette: 'emerald' })
    expect(theme.readPreferences()).toEqual({ palette: 'emerald', theme: 'system', contrast: 'balanced', motion: 'system' })
    localStorage.setItem(storage.paletteStorageKey, 'unknown')
    expect(theme.readPreferences().palette).toBe('emerald')
    theme.applyPalette('unknown')
    expect(currentPalette()).toBe('emerald')
    expect(document.documentElement.dataset.palette).toBe('emerald')

    theme.applyPalette('signal')
    expect(currentPalette()).toBe('signal')
    expect(document.documentElement.dataset.palette).toBeUndefined()
    expect(theme.readPreferences().palette).toBe('signal')
  })

  it('restores a contrast choice for existing callers using the derived key', () => {
    localStorage.setItem(storage.themeStorageKey, 'dark')
    localStorage.setItem(storage.paletteStorageKey, 'orange')
    localStorage.setItem('fixture-theme-contrast', 'invalid')
    const controller = createThemeController(storage)
    expect(controller.readPreferences()).toEqual({ palette: 'orange', theme: 'dark', contrast: 'balanced', motion: 'system' })
    for (const contrast of ['soft', 'balanced', 'high'] as const) {
      controller.applyContrast(contrast)
      const dispose = initTheme(storage)
      expect(document.documentElement.dataset.contrast).toBe(contrast)
      expect(localStorage.getItem('fixture-theme-contrast')).toBe(contrast)
      expect(controller.readPreferences()).toEqual({ palette: 'orange', theme: 'dark', contrast, motion: 'system' })
      dispose()
    }
  })

  it('uses the explicit contrast key independently of the derived key', () => {
    localStorage.setItem('fixture-theme-contrast', 'soft')
    const options = { ...storage, contrastStorageKey: 'fixture-contrast' }
    createThemeController(options).applyContrast('high')
    const dispose = initTheme(options)
    expect(document.documentElement.dataset.contrast).toBe('high')
    expect(localStorage.getItem('fixture-contrast')).toBe('high')
    expect(localStorage.getItem('fixture-theme-contrast')).toBe('soft')
    dispose()
  })

  it('keeps the app default usable when storage is denied', () => {
    const theme = createThemeController({ ...storage, defaultPalette: 'cobalt' })
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('Storage denied') })
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Storage denied') })
    try {
      expect(theme.readPreferences()).toEqual({ palette: 'cobalt', theme: 'system', contrast: 'balanced', motion: 'system' })
      theme.applyPalette(theme.readPreferences().palette)
      expect(currentPalette()).toBe('cobalt')
      theme.applyContrast('high')
      expect(document.documentElement.dataset.contrast).toBe('high')
    } finally {
      getItem.mockRestore()
      setItem.mockRestore()
    }
  })
})

it('applies saved custom tokens synchronously and follows system mode until disposed', () => {
  let matches = false
  const media = new EventTarget()
  vi.stubGlobal('matchMedia', () => Object.assign(media, { matches }))
  const root = document.documentElement
  const controller = createThemeController(storage)
  const customTheme = { accent: 140, tintSurfaces: true }
  try {
    controller.applyContrast('soft')
    controller.applyCustomTheme(customTheme)
    controller.applyTheme('system')
    const darkAccent = root.style.getPropertyValue('--accent')
    root.removeAttribute('style')
    const dispose = initTheme(storage)
    expect(root.style.getPropertyValue('--accent')).toBe(darkAccent)
    expect(root.dataset.palette).toBe('custom')
    expect(controller.readCustomTheme()).toEqual({ accent: 140, tintSurfaces: true })
    matches = true
    media.dispatchEvent(new Event('change'))
    expect(root.dataset.theme).toBe('light')
    expect(root.style.getPropertyValue('--accent')).not.toBe(darkAccent)
    const soft = generateTheme({ ...customTheme, mode: 'light', contrast: 'soft' })
    expect(root.style.getPropertyValue('--panel')).toBe(soft.panel)
    expect(root.style.getPropertyValue('--line')).toBe(soft.line)
    controller.applyContrast('high')
    const high = generateTheme({ ...customTheme, mode: 'light', contrast: 'high' })
    expect(root.style.getPropertyValue('--panel')).toBe(high.panel)
    expect(root.style.getPropertyValue('--text')).toBe(high.text)
    expect(root.style.getPropertyValue('--line-strong')).toBe(high['line-strong'])
    expect(root.style.getPropertyValue('--control-border')).toBe('')
    expect(controller.readCustomTheme()).toEqual(customTheme)
    dispose()
    matches = false
    media.dispatchEvent(new Event('change'))
    expect(root.dataset.theme).toBe('light')

    controller.applyPalette('cobalt')
    expect(root.dataset.palette).toBe('cobalt')
    expect(root.style.getPropertyValue('--accent')).toBe('')
    expect(root.dataset.contrast).toBe('high')
    expect(controller.readCustomTheme()).toBeNull()
  } finally {
    localStorage.clear()
    root.removeAttribute('style')
    delete root.dataset.contrast
    delete root.dataset.palette
    delete root.dataset.theme
    delete root.dataset.themePreference
    delete root.dataset.customTheme
    vi.unstubAllGlobals()
  }
})

it('uses a shared domain cookie first and falls back to local storage', () => {
  localStorage.clear()
  const cookie = vi.spyOn(document, 'cookie', 'get').mockReturnValue('fixture-theme=dark; fixture-theme-contrast=high; fixture-palette=emerald')
  const write = vi.spyOn(document, 'cookie', 'set').mockImplementation(() => {})
  try {
    localStorage.setItem(storage.themeStorageKey, 'light')
    expect(createThemeController(storage).readPreferences().theme).toBe('light')
    const options = { ...storage, cookieDomain: '.example.internal' }
    const controller = createThemeController(options)
    expect(controller.readPreferences()).toEqual({ palette: 'emerald', theme: 'dark', contrast: 'high', motion: 'system' })
    const dispose = initTheme(options)
    expect(document.documentElement.dataset.contrast).toBe('high')
    expect(write).toHaveBeenCalledWith(expect.stringContaining('Domain=example.internal; Path=/; Max-Age=31536000; SameSite=Lax'))
    controller.applyTheme('light')
    cookie.mockImplementation(() => { throw new Error('Storage disabled') })
    expect(controller.readPreferences().theme).toBe('light')
    dispose()
  } finally {
    write.mockRestore()
    cookie.mockRestore()
    localStorage.clear()
  }
})

it('preserves local settings when cookies parse but contain invalid preferences', () => {
  const cookie = vi.spyOn(document, 'cookie', 'get').mockReturnValue(
    'fixture-theme=invalid; fixture-theme-contrast=invalid; fixture-palette=invalid',
  )
  const write = vi.spyOn(document, 'cookie', 'set').mockImplementation(() => {})
  try {
    localStorage.setItem(storage.themeStorageKey, 'light')
    localStorage.setItem(storage.paletteStorageKey, 'orange')
    localStorage.setItem('fixture-theme-contrast', 'soft')
    const options = { ...storage, cookieDomain: 'example.internal' }
    expect(createThemeController(options).readPreferences()).toEqual({ palette: 'orange', theme: 'light', contrast: 'soft', motion: 'system' })
    const dispose = initTheme(options)
    expect(document.documentElement.dataset).toMatchObject({ palette: 'orange', theme: 'light', contrast: 'soft' })
    expect(localStorage.getItem(storage.themeStorageKey)).toBe('light')
    expect(localStorage.getItem(storage.paletteStorageKey)).toBe('orange')
    expect(localStorage.getItem('fixture-theme-contrast')).toBe('soft')
    dispose()
  } finally {
    write.mockRestore()
    cookie.mockRestore()
    localStorage.clear()
  }
})

it('uses a custom selector and serialized theme from the same storage source', () => {
  const cookie = vi.spyOn(document, 'cookie', 'get').mockReturnValue(
    'fixture-palette=custom; fixture-palette%3Acustom=invalid',
  )
  try {
    const controller = createThemeController({ ...storage, cookieDomain: 'example.internal' })
    localStorage.setItem(storage.paletteStorageKey, 'orange')
    localStorage.setItem('fixture-palette:custom', 'pui1:#52aacc:1')
    expect(controller.readPreferences().palette).toBe('orange')
    expect(controller.readCustomTheme()).toBeNull()

    localStorage.setItem(storage.paletteStorageKey, 'custom')
    expect(controller.readCustomTheme()).toEqual({ accent: '#52aacc', tintSurfaces: true })
    cookie.mockReturnValue('fixture-palette=custom; fixture-palette%3Acustom=pui1%3A%2338b88d%3A0')
    expect(controller.readCustomTheme()).toEqual({ accent: '#38b88d', tintSurfaces: false })
  } finally {
    cookie.mockRestore()
    localStorage.clear()
  }
})

it('ignores a cookie domain outside the current host', () => {
  const cookie = vi.spyOn(document, 'cookie', 'get').mockReturnValue('fixture-theme=dark')
  try {
    localStorage.setItem(storage.themeStorageKey, 'light')
    expect(createThemeController({ ...storage, cookieDomain: 'other.example.internal' }).readPreferences().theme).toBe('light')
    expect(cookie).not.toHaveBeenCalled()
  } finally {
    cookie.mockRestore()
    localStorage.clear()
  }
})

it('keeps three normalized, distinct recent themes across preset changes and initialization', () => {
  localStorage.clear()
  const options = { ...storage, customThemeStorageKey: 'fixture-custom' }
  const recentKey = 'fixture-custom:recent'
  const controller = createThemeController(options)
  localStorage.setItem(recentKey, 'pui1:#112233:0,garbage,pui1:#112233:0,pui1:140:1')
  expect(controller.readRecentCustomThemes()).toEqual([
    { accent: '#112233', tintSurfaces: false }, { accent: 140, tintSurfaces: true },
  ])
  controller.applyCustomTheme({ accent: '#ABC' })
  controller.applyCustomTheme({ accent: '#000000', tintSurfaces: true })
  controller.applyCustomTheme({ accent: '#AABBCC' })
  expect(localStorage.getItem(recentKey)).toBe('pui1:#aabbcc:0,pui1:#000000:1,pui1:#112233:0')
  controller.applyPalette('cobalt')
  expect(createThemeController(options).readRecentCustomThemes()).toHaveLength(3)

  controller.applyCustomTheme({ accent: '#abc' })
  expect(controller.removeRecentCustomTheme({ accent: '#AABBCC' })).toHaveLength(2)
  initTheme(options)()
  expect(controller.readCustomTheme()).toEqual({ accent: '#aabbcc', tintSurfaces: false })
  expect(localStorage.getItem(recentKey)).toBe('pui1:#000000:1,pui1:#112233:0')
  for (const theme of controller.readRecentCustomThemes()) controller.removeRecentCustomTheme(theme)
  expect(localStorage.getItem(recentKey)).toBe('')
  initTheme(options)()
  expect(controller.readRecentCustomThemes()).toEqual([])
})

it('persists an empty recent list in the cookie and does not restore stale local recents', () => {
  const options = { ...storage, cookieDomain: 'example.internal', recentCustomThemesStorageKey: 'fixture-recent' }
  const controller = createThemeController(options)
  const recent = { accent: 140, tintSurfaces: true }
  localStorage.setItem('fixture-recent', 'pui1:#112233:0')
  try {
    expect(controller.readRecentCustomThemes()).toEqual([{ accent: '#112233', tintSurfaces: false }])
    controller.removeRecentCustomTheme({ accent: '#112233' })
    controller.applyCustomTheme(recent)
    expect(controller.readRecentCustomThemes()).toEqual([recent])
    expect(controller.removeRecentCustomTheme(recent)).toEqual([])
    expect(localStorage.getItem('fixture-recent')).toBe('')
    expect(document.cookie).toContain('fixture-recent=')
    localStorage.setItem('fixture-recent', 'pui1:140:1')
    initTheme(options)()
    expect(controller.readRecentCustomThemes()).toEqual([])
  } finally {
    for (const name of ['fixture-recent', 'fixture-palette', 'fixture-palette:custom', 'fixture-theme', 'fixture-theme-contrast']) {
      document.cookie = `${encodeURIComponent(name)}=; Domain=example.internal; Path=/; Max-Age=0`
    }
    localStorage.clear()
    const root = document.documentElement
    root.removeAttribute('style')
    for (const key of ['palette', 'theme', 'themePreference', 'contrast', 'customTheme']) delete root.dataset[key]
  }
})
