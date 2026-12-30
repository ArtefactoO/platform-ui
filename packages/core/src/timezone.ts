import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useUIStrings } from './language-context'
import { uiMessages } from './ui-strings'
import { localeName, translateMessage } from './messages.mjs'
import { readPreferenceCookie, writePreferenceCookie } from './preference-cookie'

export const BROWSER_TIMEZONE = 'browser' as const

export type TimezonePreference = typeof BROWSER_TIMEZONE | (string & {})

export interface TimeZoneOption {
  value: TimezonePreference
  timeZone: string
  label: string
  offset: string
  isBrowser?: boolean
}

export interface FormatDateTimeInTimeZoneOptions extends Omit<Intl.DateTimeFormatOptions, 'timeZone'> {
  locale: string
  timeZone: TimezonePreference
}

export interface TimezoneFormatOptions extends Omit<Intl.DateTimeFormatOptions, 'timeZone'> {
  locale?: string
}

export interface TimezoneContextValue {
  preference: TimezonePreference
  timeZone: string
  isBrowser: boolean
  browserTimeZone: string
  badgeLabel: string | null
  setPreference: (preference: TimezonePreference) => void
  formatDateTime: (value: Date | number | string, options?: TimezoneFormatOptions) => string
  formatTime: (value: Date | number | string, options?: TimezoneFormatOptions) => string
}

export interface TimezoneProviderProps {
  children: ReactNode
  storageKey: string
  defaultTimeZone?: TimezonePreference
  cookieDomain?: string
}

const FALLBACK_TIMEZONES = [
  'UTC',
  'Pacific/Honolulu',
  'America/Anchorage',
  'America/Los_Angeles',
  'America/Denver',
  'America/Chicago',
  'America/New_York',
  'America/Sao_Paulo',
  'Atlantic/Reykjavik',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Warsaw',
  'Europe/Kyiv',
  'Europe/Istanbul',
  'Europe/Moscow',
  'Asia/Dubai',
  'Asia/Tbilisi',
  'Asia/Yerevan',
  'Asia/Baku',
  'Asia/Tashkent',
  'Asia/Almaty',
  'Asia/Kolkata',
  'Asia/Bangkok',
  'Asia/Singapore',
  'Asia/Shanghai',
  'Asia/Tokyo',
  'Asia/Seoul',
  'Australia/Sydney',
  'Pacific/Auckland',
] as const

const DEFAULT_DATETIME_OPTIONS: Intl.DateTimeFormatOptions = {
  dateStyle: 'medium',
  timeStyle: 'short',
}

const DEFAULT_TIME_OPTIONS: Intl.DateTimeFormatOptions = {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
}

const UTC_ALIASES = new Set(['UTC', 'Etc/UTC', 'Etc/GMT', 'GMT'])

function isValidTimeZone(timeZone: string): boolean {
  const trimmed = timeZone.trim()
  if (!trimmed) return false
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: trimmed })
    return true
  } catch {
    return false
  }
}

function parsePreference(value: string | null | undefined): TimezonePreference | undefined {
  if (!value) return
  const trimmed = value.trim()
  if (trimmed === BROWSER_TIMEZONE) return BROWSER_TIMEZONE
  if (isValidTimeZone(trimmed)) return trimmed
}

export function getBrowserTimeZone(): string {
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (resolved && isValidTimeZone(resolved)) return resolved
  } catch {
    // Fall back to UTC when the runtime does not expose a host timezone.
  }
  return 'UTC'
}

export function resolveTimeZone(preference: TimezonePreference): string {
  if (!preference || preference === BROWSER_TIMEZONE) return getBrowserTimeZone()
  const trimmed = preference.trim()
  if (isValidTimeZone(trimmed)) return trimmed
  return getBrowserTimeZone()
}

function formatOffsetMinutes(totalMinutes: number): string {
  if (totalMinutes === 0) return 'UTC+0'
  const sign = totalMinutes > 0 ? '+' : '-'
  const abs = Math.abs(totalMinutes)
  const hours = Math.floor(abs / 60)
  const minutes = abs % 60
  return minutes === 0
    ? `UTC${sign}${hours}`
    : `UTC${sign}${hours}:${String(minutes).padStart(2, '0')}`
}

function computeOffsetMinutesFallback(timeZone: string, date: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  const pick = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value ?? 0)
  const asUtc = Date.UTC(pick('year'), pick('month') - 1, pick('day'), pick('hour'), pick('minute'), pick('second'))
  const actualUtc = Math.floor(date.getTime() / 1000) * 1000
  return Math.round((asUtc - actualUtc) / 60_000)
}

export function formatTimeZoneOffset(timeZone: string, date: Date = new Date()): string {
  const resolved = resolveTimeZone(timeZone)
  if (UTC_ALIASES.has(resolved)) return 'UTC+0'
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: resolved,
      timeZoneName: 'shortOffset',
    }).formatToParts(date)
    const raw = parts.find((part) => part.type === 'timeZoneName')?.value?.replace(/\u2212/g, '-')
    if (raw) {
      if (raw === 'GMT' || raw === 'UTC') return 'UTC+0'
      const match = /^(?:GMT|UTC)([+-])(\d{1,2})(?::(\d{2}))?$/.exec(raw)
      if (match) {
        const sign = match[1] === '-' ? -1 : 1
        const hours = Number(match[2])
        const minutes = match[3] ? Number(match[3]) : 0
        return formatOffsetMinutes(sign * (hours * 60 + minutes))
      }
    }
  } catch {
    // Fall through to parts-based calculation.
  }
  try {
    return formatOffsetMinutes(computeOffsetMinutesFallback(resolved, date))
  } catch {
    return 'UTC+0'
  }
}

export function getTimeZoneBadgeLabel(preference: TimezonePreference, date: Date = new Date()): string | null {
  if (!preference || preference === BROWSER_TIMEZONE) return null
  const resolved = resolveTimeZone(preference)
  if (UTC_ALIASES.has(resolved)) return 'UTC'
  return formatTimeZoneOffset(resolved, date)
}

export function listAvailableTimeZones(): string[] {
  const intlWithSupported = Intl as typeof Intl & {
    supportedValuesOf?: (key: string) => string[]
  }
  let raw: string[] = []
  try {
    const supported = intlWithSupported.supportedValuesOf?.('timeZone')
    if (Array.isArray(supported) && supported.length > 0) raw = supported
  } catch {
    raw = []
  }
  const source = raw.length > 0 ? raw : [...FALLBACK_TIMEZONES]
  const seen = new Set<string>(['UTC'])
  const result = ['UTC']
  for (const zone of source) {
    if (!seen.has(zone)) {
      seen.add(zone)
      result.push(zone)
    }
  }
  return result
}

export function formatDateTimeInTimeZone(
  value: Date | number | string,
  options: FormatDateTimeInTimeZoneOptions,
): string {
  const date = value instanceof Date ? value : new Date(value)
  if (!Number.isFinite(date.getTime())) return typeof value === 'string' ? value : ''
  const { locale, timeZone, ...intlOptions } = options
  const resolved = resolveTimeZone(timeZone)
  const formatOptions = Object.keys(intlOptions).length > 0 ? intlOptions : DEFAULT_DATETIME_OPTIONS
  return new Intl.DateTimeFormat(locale, { ...formatOptions, timeZone: resolved }).format(date)
}

const TimezoneContext = createContext<TimezoneContextValue | null>(null)

export function TimezoneProvider({
  children,
  storageKey,
  defaultTimeZone = BROWSER_TIMEZONE,
  cookieDomain,
}: TimezoneProviderProps) {
  const { locale: defaultLocale } = useUIStrings()
  const fallback = useMemo(
    () => parsePreference(defaultTimeZone) ?? BROWSER_TIMEZONE,
    [defaultTimeZone],
  )
  const readPreference = useCallback((storageEvent?: StorageEvent) => {
    const cookie = parsePreference(readPreferenceCookie(storageKey, cookieDomain))
    if (cookie !== undefined) return cookie
    try {
      return parsePreference(storageEvent && !storageEvent.storageArea ? storageEvent.newValue : localStorage.getItem(storageKey))
    } catch {
      return undefined
    }
  }, [storageKey, cookieDomain])
  const [preference, setPreferenceState] = useState(() => readPreference() ?? fallback)

  const setPreference = useCallback((next: TimezonePreference) => {
    const normalized = parsePreference(next) ?? BROWSER_TIMEZONE
    setPreferenceState(normalized)
    writePreferenceCookie(storageKey, normalized, cookieDomain)
    try {
      localStorage.setItem(storageKey, normalized)
    } catch {
      // Keep the selected timezone for the active session when storage is unavailable.
    }
  }, [storageKey, cookieDomain])

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.storageArea && event.storageArea !== localStorage) return
      if (event.key === storageKey) setPreferenceState(readPreference(event) ?? fallback)
      else if (event.key === null) setPreferenceState(readPreference() ?? fallback)
    }
    const resume = () => {
      const saved = readPreference()
      if (saved !== undefined) setPreferenceState(saved)
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') resume()
    }
    window.addEventListener('storage', onStorage)
    window.addEventListener('focus', resume)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('focus', resume)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [storageKey, fallback, readPreference])

  const value = useMemo<TimezoneContextValue>(() => {
    const browserTimeZone = getBrowserTimeZone()
    const timeZone = resolveTimeZone(preference)
    const isBrowser = preference === BROWSER_TIMEZONE
    const badgeLabel = getTimeZoneBadgeLabel(preference)

    const formatDateTime: TimezoneContextValue['formatDateTime'] = (input, options = {}) => {
      const { locale = defaultLocale, ...rest } = options
      return formatDateTimeInTimeZone(input, { ...rest, locale, timeZone: preference })
    }

    const formatTime: TimezoneContextValue['formatTime'] = (input, options = {}) => {
      const { locale = defaultLocale, ...rest } = options
      const formatOptions = Object.keys(rest).length > 0 ? rest : DEFAULT_TIME_OPTIONS
      return formatDateTimeInTimeZone(input, { ...formatOptions, locale, timeZone: preference })
    }

    return {
      preference,
      timeZone,
      isBrowser,
      browserTimeZone,
      badgeLabel,
      setPreference,
      formatDateTime,
      formatTime,
    }
  }, [preference, defaultLocale, setPreference])

  return createElement(TimezoneContext.Provider, { value }, children)
}

export function useOptionalTimezone(): TimezoneContextValue | null {
  return useContext(TimezoneContext)
}

export function useTimezone(): TimezoneContextValue {
  const context = useContext(TimezoneContext)
  const { locale: defaultLocale } = useUIStrings()

  return useMemo<TimezoneContextValue>(() => {
    if (context) return context
    const browserTimeZone = getBrowserTimeZone()
    return {
      preference: BROWSER_TIMEZONE,
      timeZone: browserTimeZone,
      isBrowser: true,
      browserTimeZone,
      badgeLabel: null,
      setPreference: () => {},
      formatDateTime: (input, options = {}) => {
        const { locale = defaultLocale, ...rest } = options
        return formatDateTimeInTimeZone(input, { ...rest, locale, timeZone: BROWSER_TIMEZONE })
      },
      formatTime: (input, options = {}) => {
        const { locale = defaultLocale, ...rest } = options
        const formatOptions = Object.keys(rest).length > 0 ? rest : DEFAULT_TIME_OPTIONS
        return formatDateTimeInTimeZone(input, { ...formatOptions, locale, timeZone: BROWSER_TIMEZONE })
      },
    }
  }, [context, defaultLocale])
}

export interface TimeFormatOptions {
  locale?: string
}

export interface RelativeTimeOptions extends TimeFormatOptions {
  now?: Date | number
  /** Defaults to long in Core formatters. */
  style?: 'compact' | 'long'
}

export interface SmartDateTimeOptions extends Omit<RelativeTimeOptions, 'style'> {
  timeZone?: TimezonePreference
}

const minute = 60_000
const hour = 60 * minute
const day = 24 * hour

const durationUnits = {
  ru: [[86400, ' д'], [3600, ' ч'], [60, ' м'], [1, ' с']],
  en: [[86400, 'd'], [3600, 'h'], [60, 'm'], [1, 's']],
  uz: [[86400, ' kun'], [3600, ' soat'], [60, ' daq'], [1, ' son']],
} as const

function timeLocale(locale: string | undefined) {
  const language = locale?.toLowerCase().split('-')[0]
  return language === 'ru' || language === 'uz' ? language : 'en'
}

export function relativeTimeParts(value: Date | number | string, now: Date | number) {
  const difference = new Date(value).getTime() - Number(now)
  if (!Number.isFinite(difference)) return null
  const age = Math.abs(difference)
  if (age < minute) return { count: 0, unit: 'relativeJustNow', future: false } as const
  const duration = age >= day ? day : age >= hour ? hour : minute
  const unit = duration === day ? 'relativeDays' : duration === hour ? 'relativeHours' : 'relativeMinutes'
  return { count: Math.floor(age / duration), unit, future: difference > 0 } as const
}

export function formatRelative(value: Date | number | string, { now = Date.now(), locale, style = 'long' }: RelativeTimeOptions = {}): string {
  const parts = relativeTimeParts(value, now)
  if (!parts) return ''
  const language = timeLocale(locale)
  const count = new Intl.NumberFormat(language).format(parts.count)
  const interval = translateMessage(uiMessages, language, parts.unit, { count })
  return parts.count === 0 || (!parts.future && style === 'compact') ? interval : translateMessage(
    uiMessages, language, parts.future ? 'relativeFuture' : 'relativePast', { interval },
  )
}

export function formatDuration(ms: number, { locale }: TimeFormatOptions = {}): string {
  if (!Number.isFinite(ms)) return ''
  let remaining = Math.floor(Math.max(0, ms) / 1000)
  const units = durationUnits[timeLocale(locale)]
  const parts: string[] = []
  for (const [seconds, suffix] of units) {
    const amount = Math.floor(remaining / seconds)
    remaining %= seconds
    if (amount > 0) parts.push(`${amount}${suffix}`)
  }
  return parts.slice(0, 2).join(' ') || `0${units[3][1]}`
}

export function formatSmartDateTime(value: Date | number | string, {
  now = Date.now(), locale, timeZone = BROWSER_TIMEZONE,
}: SmartDateTimeOptions = {}): string {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime()) || !Number.isFinite(Number(now))) return ''
  const language = timeLocale(locale)
  const zone = resolveTimeZone(timeZone)
  const calendar = new Intl.DateTimeFormat(localeName(language), { dateStyle: 'short', timeZone: zone })
  const clock = new Intl.DateTimeFormat(localeName(language), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: zone })
  const time = clock.format(date)
  if (calendar.format(date) === calendar.format(now)) return time
  const parts = calendar.formatToParts(date)
  return `${parts.find(({ type }) => type === 'day')?.value.padStart(2, '0')}.${parts.find(({ type }) => type === 'month')?.value.padStart(2, '0')} ${time}`
}
