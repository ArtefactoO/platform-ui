// @vitest-environment-options {"url":"https://app.example.org/account"}
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { createI18n, useUILanguageControl } from './i18n'
import {
  BROWSER_TIMEZONE,
  TimezoneProvider,
  formatDateTimeInTimeZone,
  formatTimeZoneOffset,
  getBrowserTimeZone,
  getTimeZoneBadgeLabel,
  listAvailableTimeZones,
  resolveTimeZone,
  useTimezone,
} from './timezone'

const STORAGE_KEY = 'test-timezone-pref'
const LANG_STORAGE_KEY = 'test-lang-control'

afterEach(() => {
  localStorage.removeItem(STORAGE_KEY)
  localStorage.removeItem(LANG_STORAGE_KEY)
  document.cookie = `${STORAGE_KEY}=; Domain=example.org; Path=/; Max-Age=0; Secure`
})

describe('timezone helpers', () => {
  it('resolves browser timezone and validates IANA zones', () => {
    const browserTz = getBrowserTimeZone()
    expect(browserTz.length).toBeGreaterThan(0)
    expect(resolveTimeZone(BROWSER_TIMEZONE)).toBe(browserTz)
    expect(resolveTimeZone('Asia/Tashkent')).toBe('Asia/Tashkent')
    expect(resolveTimeZone('Invalid/Zone_Name')).toBe(browserTz)
  })

  it('formats standard and half-hour offsets and badge labels', () => {
    const winter = new Date('2026-01-15T12:00:00Z')
    expect(formatTimeZoneOffset('UTC', winter)).toBe('UTC+0')
    expect(formatTimeZoneOffset('Europe/Moscow', winter)).toBe('UTC+3')
    expect(formatTimeZoneOffset('Asia/Tashkent', winter)).toBe('UTC+5')
    expect(formatTimeZoneOffset('America/New_York', winter)).toBe('UTC-5')
    expect(formatTimeZoneOffset('Asia/Kolkata', winter)).toBe('UTC+5:30')

    expect(getTimeZoneBadgeLabel(BROWSER_TIMEZONE, winter)).toBeNull()
    expect(getTimeZoneBadgeLabel('UTC', winter)).toBe('UTC')
    expect(getTimeZoneBadgeLabel('Asia/Tashkent', winter)).toBe('UTC+5')
    expect(getTimeZoneBadgeLabel('America/New_York', winter)).toBe('UTC-5')
  })

  it('lists available timezones with UTC first and formats timestamps in target zone', () => {
    const zones = listAvailableTimeZones()
    expect(zones[0]).toBe('UTC')
    expect(new Set(zones).size).toBe(zones.length)
    expect(zones).toContain('Asia/Tashkent')

    const sample = '2026-01-15T12:30:00Z'
    const utcFormatted = formatDateTimeInTimeZone(sample, {
      locale: 'en-US',
      timeZone: 'UTC',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
    const tashkentFormatted = formatDateTimeInTimeZone(sample, {
      locale: 'en-US',
      timeZone: 'Asia/Tashkent',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
    expect(utcFormatted).toBe('12:30')
    expect(tashkentFormatted).toBe('17:30')
  })
})

describe('TimezoneProvider and useUILanguageControl', () => {
  it('persists timezone preference and syncs across storage events', async () => {
    const user = userEvent.setup()

    function Probe() {
      const tz = useTimezone()
      return (
        <div>
          <span data-testid="pref">{tz.preference}</span>
          <span data-testid="tz">{tz.timeZone}</span>
          <span data-testid="browser">{String(tz.isBrowser)}</span>
          <span data-testid="badge">{tz.badgeLabel ?? 'none'}</span>
          <span data-testid="time">{tz.formatTime('2026-01-15T12:30:45Z', { locale: 'en-US' })}</span>
          <button type="button" onClick={() => tz.setPreference('UTC')}>Set UTC</button>
          <button type="button" onClick={() => tz.setPreference('Asia/Tashkent')}>Set Tashkent</button>
          <button type="button" onClick={() => tz.setPreference(BROWSER_TIMEZONE)}>Set Browser</button>
        </div>
      )
    }

    render(
      <TimezoneProvider storageKey={STORAGE_KEY}>
        <Probe />
      </TimezoneProvider>,
    )

    expect(screen.getByTestId('pref')).toHaveTextContent('browser')
    expect(screen.getByTestId('browser')).toHaveTextContent('true')
    expect(screen.getByTestId('badge')).toHaveTextContent('none')

    await user.click(screen.getByRole('button', { name: 'Set UTC' }))
    expect(screen.getByTestId('pref')).toHaveTextContent('UTC')
    expect(screen.getByTestId('tz')).toHaveTextContent('UTC')
    expect(screen.getByTestId('browser')).toHaveTextContent('false')
    expect(screen.getByTestId('badge')).toHaveTextContent('UTC')
    expect(screen.getByTestId('time')).toHaveTextContent('12:30:45')
    expect(localStorage.getItem(STORAGE_KEY)).toBe('UTC')

    await user.click(screen.getByRole('button', { name: 'Set Tashkent' }))
    expect(screen.getByTestId('badge')).toHaveTextContent('UTC+5')
    expect(screen.getByTestId('time')).toHaveTextContent('17:30:45')

    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY, newValue: 'UTC' }))
    })
    expect(screen.getByTestId('pref')).toHaveTextContent('UTC')

    await user.click(screen.getByRole('button', { name: 'Set Browser' }))
    expect(screen.getByTestId('pref')).toHaveTextContent('browser')
    expect(screen.getByTestId('badge')).toHaveTextContent('none')
  })

  it('exposes language controller via useUILanguageControl inside createI18n Provider', async () => {
    const user = userEvent.setup()
    const { Provider } = createI18n({}, { storageKey: LANG_STORAGE_KEY, defaultLanguage: 'ru' })

    function ControlProbe() {
      const control = useUILanguageControl()
      return (
        <div>
          <span data-testid="lang">{control?.language ?? 'none'}</span>
          <button type="button" onClick={() => control?.setLanguage('en')}>Switch EN</button>
        </div>
      )
    }

    render(<Provider><ControlProbe /></Provider>)
    expect(screen.getByTestId('lang')).toHaveTextContent('ru')
    await user.click(screen.getByRole('button', { name: 'Switch EN' }))
    expect(screen.getByTestId('lang')).toHaveTextContent('en')
    expect(document.documentElement.lang).toBe('en')
  })
})

it.each([
  { trigger: 'focus', cookie: 'Asia/Tokyo', storage: 'Asia/Tashkent', expected: 'Asia/Tokyo' },
  { trigger: 'focus', cookie: undefined, storage: 'Asia/Tashkent', expected: 'Asia/Tashkent' },
  { trigger: 'visibilitychange', cookie: 'Asia/Tokyo', storage: 'Asia/Tokyo', expected: 'Asia/Tokyo' },
  { trigger: 'storage', cookie: 'Asia/Tokyo', storage: 'Asia/Tashkent', expected: 'Asia/Tokyo' },
])('reads the shared timezone on $trigger without overwriting it ($expected)', ({ trigger, cookie, storage, expected }) => {
  function Probe() {
    return <output>{useTimezone().timeZone}</output>
  }

  localStorage.setItem(STORAGE_KEY, 'UTC')
  render(<TimezoneProvider storageKey={STORAGE_KEY} cookieDomain="example.org"><Probe /></TimezoneProvider>)
  expect(screen.getByRole('status')).toHaveTextContent('UTC')

  localStorage.setItem(STORAGE_KEY, storage)
  if (cookie) document.cookie = `${STORAGE_KEY}=${encodeURIComponent(cookie)}; Domain=example.org; Path=/; Secure`
  act(() => {
    if (trigger === 'storage') window.dispatchEvent(new StorageEvent(trigger, { key: STORAGE_KEY, newValue: storage, storageArea: localStorage }))
    else (trigger === 'focus' ? window : document).dispatchEvent(new Event(trigger))
  })

  expect(screen.getByRole('status')).toHaveTextContent(expected)
  expect(localStorage.getItem(STORAGE_KEY)).toBe(storage)
  if (cookie) expect(document.cookie).toContain(`${STORAGE_KEY}=${encodeURIComponent(cookie)}`)
})

it.each(['focus', 'visibilitychange'])('refreshes a missed same-value write on %s and keeps the draft', trigger => {
  function Probe() {
    return <><output>{useTimezone().timeZone}</output><input aria-label="Draft" defaultValue="unsaved" /></>
  }

  localStorage.setItem(STORAGE_KEY, 'UTC')
  render(<TimezoneProvider storageKey={STORAGE_KEY}><Probe /></TimezoneProvider>)
  const draft = screen.getByRole('textbox', { name: 'Draft' })
  fireEvent.change(draft, { target: { value: 'typing…' } })
  expect(screen.getByRole('status')).toHaveTextContent('UTC')

  localStorage.setItem(STORAGE_KEY, 'Asia/Tokyo')
  localStorage.setItem(STORAGE_KEY, 'Asia/Tokyo')
  expect(screen.getByRole('status')).toHaveTextContent('UTC')
  act(() => (trigger === 'focus' ? window : document).dispatchEvent(new Event(trigger)))

  expect(screen.getByRole('status')).toHaveTextContent('Asia/Tokyo')
  expect(screen.getByRole('textbox', { name: 'Draft' })).toBe(draft)
  expect(draft).toHaveValue('typing…')
})
