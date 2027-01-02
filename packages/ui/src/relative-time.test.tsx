import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { createI18n } from './i18n'
import { RelativeTime, useTimeFormat } from './relative-time'
import { TimezoneProvider, useTimezone } from './timezone'

const value = '2026-04-04T20:00:00Z'
const now = new Date('2026-04-04T20:02:00Z')
const storageKey = 'relative-timezone'
const { Provider, useI18n } = createI18n({ app: { ru: 'App', en: 'App', 'zz-ZZ': 'App' } }, {
  languages: ['ru', 'en', 'zz-ZZ'], storageKey: 'relative-language', defaultLanguage: 'ru',
  uiMessages: { relativeMinutes: { 'zz-ZZ': '{count} custom' } },
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  localStorage.clear()
})

function Probe() {
  const { setPreference } = useTimezone()
  const { setLanguage } = useI18n()
  const { formatDate, formatTime, formatDateTime } = useTimeFormat()
  return (
    <>
      <button onClick={() => setPreference('Asia/Tokyo')}>Tokyo</button>
      <button onClick={() => setLanguage('en')}>English</button>
      <button onClick={() => setLanguage('zz-ZZ')}>Custom</button>
      <output>{formatDate(value)} {formatTime(value)} {formatDateTime(null)} {formatDateTime('bad')}</output>
      <RelativeTime value={value} refreshIntervalMs={0} />
    </>
  )
}

it('uses the active timezone and i18n locale, including overrides and invalid values', () => {
  vi.useFakeTimers({ now })
  const { container } = render(<Provider><TimezoneProvider storageKey={storageKey} defaultTimeZone="UTC"><Probe /></TimezoneProvider></Provider>)
  const time = container.querySelector('time')!
  expect(time).toHaveAttribute('datetime', '2026-04-04T20:00:00.000Z')
  expect(time).toHaveTextContent('2 мин')
  act(() => time.focus())
  expect(time).toHaveAccessibleDescription(/20:00/)
  fireEvent.click(screen.getByText('Tokyo'))
  expect(screen.getByRole('status')).toHaveTextContent('05:00:00')
  expect(time).toHaveAccessibleDescription(/05:00/)
  expect(time).toHaveTextContent('2 мин')
  fireEvent.click(screen.getByText('English'))
  expect(time).toHaveTextContent('2m')
  expect(screen.getByRole('status')).toHaveTextContent('5 Apr 2026')
  fireEvent.click(screen.getByText('Custom'))
  expect(time).toHaveTextContent('2 custom')
  expect(screen.getByRole('status')).toHaveTextContent('5 Apr 2026')
})

it('suspends updates while hidden and resumes at the current time', () => {
  vi.useFakeTimers({ now: new Date(value) })
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
  const { container } = render(<Provider><RelativeTime value={value} refreshIntervalMs={1_000} tooltip={false} /></Provider>)
  const time = container.querySelector('time')!
  expect(time).toHaveTextContent('только что')
  hidden.mockReturnValue(true)
  act(() => document.dispatchEvent(new Event('visibilitychange')))
  expect(vi.getTimerCount()).toBe(0)
  act(() => vi.advanceTimersByTime(60_000))
  expect(time).toHaveTextContent('только что')
  hidden.mockReturnValue(false)
  act(() => document.dispatchEvent(new Event('visibilitychange')))
  expect(time).toHaveTextContent('1 мин')
  act(() => vi.advanceTimersByTime(60_000))
  expect(time).toHaveTextContent('2 мин')
})

it('uses a fallback for an invalid timestamp', () => {
  const { container } = render(<RelativeTime value={new Date(NaN)} fallback="Unknown" />)
  expect(container.querySelector('time')).toBeNull()
  expect(screen.getByText('Unknown')).toBeVisible()
})

it('uses a hyphen for a missing timestamp by default', () => {
  const { container } = render(<RelativeTime value={null} />)
  expect(container.textContent).toBe('-')
})

it('includes the past direction in long mode and keeps the existing future and just-now labels', () => {
  vi.useFakeTimers({ now })
  const { rerender } = render(<RelativeTime value={value} style="long" tooltip={false} />)
  expect(screen.getByText('2 мин назад')).toBeVisible()
  rerender(<RelativeTime value={Number(now) + 60_000} style="long" tooltip={false} />)
  expect(screen.getByText('через 1 мин')).toBeVisible()
  rerender(<RelativeTime value={now} style="long" tooltip={false} />)
  expect(screen.getByText('только что')).toBeVisible()
})
