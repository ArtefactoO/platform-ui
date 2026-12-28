// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://app.example.org/account"}
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createI18n, dateFormatter, localeName, translateMessage, useUIStrings } from './i18n'
import { TimezoneProvider, useTimezone } from './timezone'

const storageKey = 'app:preference'
const encodedKey = encodeURIComponent(storageKey)

function setCookie(value: string) {
  document.cookie = `${encodedKey}=${encodeURIComponent(value)}; Domain=example.org; Path=/; Secure`
}

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
  document.cookie = `${encodedKey}=; Domain=example.org; Path=/; Max-Age=0; Secure`
})

function LanguageControl({ cookieDomain }: { cookieDomain?: string }) {
  const { Provider, useI18n } = createI18n({}, { storageKey, cookieDomain, defaultLanguage: 'ru' })
  function Control() {
    const { language, setLanguage } = useI18n()
    return <button type="button" onClick={() => setLanguage('en')}>{language}</button>
  }
  return <Provider><Control /></Provider>
}

function TimezoneControl({ cookieDomain }: { cookieDomain?: string }) {
  function Control() {
    const { preference, setPreference } = useTimezone()
    return <button type="button" onClick={() => setPreference('Asia/Tokyo')}>{preference}</button>
  }
  return (
    <TimezoneProvider storageKey={storageKey} cookieDomain={cookieDomain} defaultTimeZone="browser">
      <Control />
    </TimezoneProvider>
  )
}

describe.each([
  { name: 'createI18n', Control: LanguageControl, persisted: 'en', fallback: 'ru' },
  { name: 'TimezoneProvider', Control: TimezoneControl, persisted: 'Asia/Tokyo', fallback: 'browser' },
])('$name preference cookie', ({ Control, persisted, fallback }) => {
  it('prefers the cookie to local storage and writes changes to both', () => {
    localStorage.setItem(storageKey, fallback)
    setCookie(persisted)
    const cookieSetter = vi.spyOn(document, 'cookie', 'set')

    render(<Control cookieDomain=".EXAMPLE.ORG" />)
    const button = screen.getByRole('button', { name: persisted })
    fireEvent.click(button)

    expect(localStorage.getItem(storageKey)).toBe(persisted)
    expect(cookieSetter).toHaveBeenCalledWith(
      `${encodedKey}=${encodeURIComponent(persisted)}; Domain=example.org; Path=/; Max-Age=31536000; SameSite=Lax; Secure`,
    )
    expect(document.cookie).toContain(`${encodedKey}=${encodeURIComponent(persisted)}`)
  })

  it('persists a new choice for a subsequent load', () => {
    const { unmount } = render(<Control cookieDomain="example.org" />)
    fireEvent.click(screen.getByRole('button', { name: fallback }))
    unmount()
    localStorage.clear()

    render(<Control cookieDomain="example.org" />)
    expect(screen.getByRole('button', { name: persisted })).toBeVisible()
  })

  it.each(['missing', 'invalid', 'malformed'] as const)('uses local storage when the cookie is %s', (kind) => {
    if (kind === 'invalid') setCookie('unsupported')
    if (kind === 'malformed') document.cookie = `${encodedKey}=%AA; Path=/; Secure`
    localStorage.setItem(storageKey, persisted)

    render(<Control cookieDomain="example.org" />)
    expect(screen.getByRole('button', { name: persisted })).toBeVisible()
    if (kind === 'malformed') document.cookie = `${encodedKey}=; Path=/; Max-Age=0; Secure`
  })

  it('uses the configured default when neither cookie nor storage has a valid value', () => {
    setCookie('unsupported')
    localStorage.setItem(storageKey, 'unsupported')

    render(<Control cookieDomain="example.org" />)
    expect(screen.getByRole('button', { name: fallback })).toBeVisible()
  })

  it.each([undefined, 'ample.org', 'example.org; Path=/'])('uses only local storage with cookieDomain %s', (domain) => {
    setCookie(persisted)
    localStorage.setItem(storageKey, fallback)
    const writeCookie = vi.spyOn(document, 'cookie', 'set')

    render(<Control cookieDomain={domain} />)
    fireEvent.click(screen.getByRole('button', { name: fallback }))

    expect(localStorage.getItem(storageKey)).toBe(persisted)
    expect(writeCookie).not.toHaveBeenCalled()
  })
})

it('persists and restores an additional language with configured locale and fallback', () => {
  const { Provider, useI18n } = createI18n(
    { title: { uz: 'Sozlamalar' }, owner: { ru: 'Владелец', en: 'Owner' } },
    {
      storageKey, cookieDomain: 'example.org', languages: ['ru', 'en', 'uz'],
      defaultLanguage: 'en', fallbackLanguage: 'ru', locales: { uz: 'uz-Cyrl-UZ' },
      uiMessages: { close: { uz: 'Yopish' } },
    },
  )
  function Control() {
    const { language, locale, setLanguage, t } = useI18n()
    const ui = useUIStrings()
    return <button onClick={() => setLanguage('uz')}>{[language, locale, ui.locale, t('title'), t('owner'), ui.t('close'), ui.t('save')].join(' / ')}</button>
  }

  const { unmount } = render(<Provider><Control /></Provider>)
  fireEvent.click(screen.getByRole('button'))
  expect(screen.getByRole('button')).toHaveTextContent('uz / uz-Cyrl-UZ / uz-Cyrl-UZ / Sozlamalar / Владелец / Yopish / Сохранить')
  expect(document.documentElement.lang).toBe('uz')
  expect(localStorage.getItem(storageKey)).toBe('uz')
  expect(document.cookie).toContain(`${encodedKey}=uz`)
  unmount()

  localStorage.setItem(storageKey, 'en')
  const cookieMount = render(<Provider><Control /></Provider>)
  expect(document.documentElement.lang).toBe('uz')
  cookieMount.unmount()

  setCookie('unsupported')
  render(<Provider><Control /></Provider>)
  expect(document.documentElement.lang).toBe('uz')
})

it('uses English, Russian, the first available translation, then the key', () => {
  const catalog = { english: { en: 'Hi {name}', ru: 'Привет' }, russian: { ru: 'Текст' }, german: { de: 'Text' }, missing: {} }
  expect(translateMessage(catalog, 'uz', 'english', { name: 'Sam' })).toBe('Hi Sam')
  expect(translateMessage(catalog, 'uz', 'russian')).toBe('Текст')
  expect(translateMessage(catalog, 'uz', 'german')).toBe('Text')
  expect(translateMessage(catalog, 'uz', 'missing')).toBe('missing')
  expect(localeName('uz')).toBe('uz-Latn-UZ')
  expect(localeName('de')).toBe('de')
  expect(localeName('invalid_locale')).toBe('en-GB')
})

it('uses the explicit locale fallback for a well-formed unsupported locale', () => {
  expect(localeName('zz-ZZ')).toBe('en-GB')
  expect(localeName('uz', { uz: 'zz-ZZ' })).toBe('en-GB')
  expect(dateFormatter('zz-ZZ', { dateStyle: 'long' }).resolvedOptions().locale).toBe('en-GB')
})
