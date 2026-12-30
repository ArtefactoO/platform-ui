import { describe, expect, it } from 'vitest'
import { formatDuration, formatRelative, formatSmartDateTime } from './timezone'

describe('compact time formats', () => {
  const now = Date.parse('2026-07-12T21:15:00Z')

  it('formats relative past and future times in Russian and English', () => {
    expect(formatRelative(now - 300_000, { now, locale: 'ru-RU' })).toBe('5 мин назад')
    expect(formatRelative(now - 300_000, { now })).toBe('5m ago')
    expect(formatRelative(now + 3_600_000, { now })).toBe('in 1h')
    expect(formatRelative(now, { now, locale: 'ru' })).toBe('только что')
    expect(formatRelative('invalid', { now })).toBe('')
  })

  it('limits durations to two units and handles negative or invalid input', () => {
    expect(formatDuration(8_100_000, { locale: 'ru' })).toBe('2 ч 15 м')
    expect(formatDuration(8_100_000)).toBe('2h 15m')
    expect(formatDuration(-1)).toBe('0s')
    expect(formatDuration(Infinity)).toBe('')
  })

  it('compares calendar dates in the selected zone across midnight and year boundaries', () => {
    expect(formatSmartDateTime('2026-07-12T20:55:00Z', { now, timeZone: 'Europe/Moscow' })).toBe('12.07 23:55')
    expect(formatSmartDateTime('2026-07-12T20:55:00Z', { now, timeZone: 'UTC', locale: 'ru' })).toBe('20:55')
    expect(formatSmartDateTime('2025-07-12T20:55:00Z', { now, timeZone: 'UTC' })).toBe('12.07 20:55')
    expect(formatSmartDateTime('invalid', { now })).toBe('')
  })

  it.each(['uz', 'uz-Latn-UZ'])('formats time for %s', (locale) => {
    expect(formatRelative(now - 300_000, { now, locale })).toBe('5 daq oldin')
    expect(formatRelative(now + 3_600_000, { now, locale })).toBe('1 soatdan keyin')
    expect(formatRelative(now, { now, locale })).toBe('hozirgina')
    expect(formatDuration(90_000_000, { locale })).toBe('1 kun 1 soat')
    expect(formatDuration(125_000, { locale })).toBe('2 daq 5 son')
    expect(formatDuration(0, { locale })).toBe('0 son')
    expect(formatSmartDateTime('2026-07-12T20:55:00Z', { now, timeZone: 'UTC', locale })).toBe('20:55')
    expect(formatSmartDateTime('2026-07-12T20:55:00Z', { now, timeZone: 'Asia/Tashkent', locale })).toBe('01:55')
    expect(formatSmartDateTime('2026-07-12T18:55:00Z', { now, timeZone: 'Asia/Tashkent', locale })).toBe('12.07 23:55')
  })
})

it.each([
  ['ru', '3 мин', '3 мин назад', 'через 3 мин', 'только что'],
  ['en', '3m', '3m ago', 'in 3m', 'just now'],
  ['uz', '3 daq', '3 daq oldin', '3 daqdan keyin', 'hozirgina'],
])('supports compact and long relative times in %s', (locale, compact, long, future, justNow) => {
  const now = 300_000
  expect(formatRelative(now - 180_000, { now, locale, style: 'compact' })).toBe(compact)
  expect(formatRelative(now - 180_000, { now, locale, style: 'long' })).toBe(long)
  expect(formatRelative(now + 180_000, { now, locale, style: 'long' })).toBe(future)
  expect(formatRelative(now, { now, locale, style: 'long' })).toBe(justNow)
})
