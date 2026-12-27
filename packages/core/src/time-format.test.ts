import { describe, expect, it } from 'vitest'
import { formatDuration, formatRelative, formatSmartDateTime } from './timezone'

describe('compact time formats', () => {
  const now = Date.parse('2026-07-12T21:15:00Z')

  it('formats relative past and future times in both languages', () => {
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
})
