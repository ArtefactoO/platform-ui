import { addDays, startOfDay } from './calendar-date'
export { addDays, startOfDay, startOfMonth } from './calendar-date'
import { dateFormatter, type LanguageCode } from '@sintezza/platform-ui-core/messages'

const MINUTE = 60_000
export const DAY = 24 * 60 * MINUTE

const durations = {
  '15m': 15 * MINUTE,
  '1h': 60 * MINUTE,
  '6h': 6 * 60 * MINUTE,
  '24h': DAY,
  '7d': 7 * DAY,
  '30d': 30 * DAY,
  '60d': 60 * DAY,
} as const

export const presetMessages = {
  '15m': 'timeRangeLast15Minutes',
  '1h': 'timeRangeLastHour',
  '6h': 'timeRangeLast6Hours',
  '24h': 'timeRangeLast24Hours',
  '7d': 'timeRangeLast7Days',
  '30d': 'timeRangeLast30Days',
  '60d': 'timeRangeLast60Days',
  today: 'timeRangeToday',
  yesterday: 'timeRangeYesterday',
  thisWeek: 'timeRangeThisWeek',
} as const

type BuiltInPreset = keyof typeof presetMessages
type RelativeRange = { kind: 'preset'; preset: BuiltInPreset; durationMs?: never }
  | { kind: 'preset'; preset: string; durationMs: number }

export type TimeRangeValue = RelativeRange
  | { kind: 'absolute'; from: string | Date; to: string | Date }

export type TimeRangePreset =
  | { id: BuiltInPreset; label?: string | Readonly<Record<LanguageCode, string>>; durationMs?: never }
  | { id: string; label: string | Readonly<Record<LanguageCode, string>>; durationMs: number }

export const defaultTimeRangePresets: readonly TimeRangePreset[] =
  (Object.keys(presetMessages) as BuiltInPreset[]).map(id => ({ id }))

export function isBuiltInPreset(id: string): id is BuiltInPreset {
  return Object.hasOwn(presetMessages, id)
}

export function isCalendarPreset(preset: TimeRangePreset): boolean {
  return preset.durationMs === undefined && !Object.hasOwn(durations, preset.id)
}

export function presetValue(preset: TimeRangePreset): RelativeRange {
  return preset.durationMs === undefined
    ? { kind: 'preset', preset: preset.id }
    : { kind: 'preset', preset: preset.id, durationMs: preset.durationMs }
}

export function resolveTimeRange(value: TimeRangeValue, now = new Date()): { from: Date; to: Date } {
  if (value.kind === 'absolute') return { from: new Date(value.from), to: new Date(value.to) }

  if (value.durationMs === undefined) {
    const today = startOfDay(now)
    switch (value.preset) {
      case 'today': return { from: today, to: new Date(now) }
      case 'yesterday': return { from: addDays(today, -1), to: today }
      case 'thisWeek': return { from: addDays(today, -((today.getDay() + 6) % 7)), to: new Date(now) }
    }
  }

  const duration = value.durationMs ??
    (Object.hasOwn(durations, value.preset) ? durations[value.preset as keyof typeof durations] : NaN)
  return { from: new Date(now.getTime() - duration), to: new Date(now) }
}

export type ResolvedRange = ReturnType<typeof resolveTimeRange>

export function absoluteValue({ from, to }: ResolvedRange): Extract<TimeRangeValue, { kind: 'absolute' }> {
  return { kind: 'absolute', from: from.toISOString(), to: to.toISOString() }
}

export function isValidDate(date: Date): boolean {
  return Number.isFinite(date.getTime())
}

export function rangeIssue({ from, to }: ResolvedRange, now: Date, allowFuture: boolean, maxSpanDays?: number) {
  if (!isValidDate(from) || !isValidDate(to)) return 'timeRangeInvalidDate'
  if (from >= to) return 'timeRangeInvalidOrder'
  if (!allowFuture && to > now) return 'timeRangeFuture'
  if (maxSpanDays !== undefined && to.getTime() - from.getTime() > maxSpanDays * DAY) return 'timeRangeMaxSpan'
  return null
}

export function shiftRange(
  { from, to }: ResolvedRange, direction: -1 | 1, now: Date, allowFuture: boolean,
): ResolvedRange {
  const span = to.getTime() - from.getTime()
  const nextEnd = to.getTime() + direction * span
  const end = allowFuture ? nextEnd : Math.min(nextEnd, now.getTime())
  return { from: new Date(end - span), to: new Date(end) }
}

export function stepForwardAvailableAt({ from, to }: ResolvedRange) {
  const span = to.getTime() - from.getTime()
  return to.getTime() + Math.min(MINUTE, span / 2)
}

export function formatInput(date: Date, language: LanguageCode): string {
  if (!isValidDate(date)) return ''
  const year = String(date.getFullYear()).padStart(4, '0')
  const [month, day, hours, minutes] =
    [date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes()].map(n => String(n).padStart(2, '0'))
  return (language === 'ru' ? `${day}.${month}.${year}` : `${year}-${month}-${day}`) + ` ${hours}:${minutes}`
}

export function parseInput(text: string): Date {
  const value = text.trim()
  const iso = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(value)
  const ru = /^(\d{2})\.(\d{2})\.(\d{4}) (\d{2}):(\d{2})$/.exec(value)
  const parts = iso ?? ru
  if (!parts) return new Date(NaN)

  const [a, month, c, hours, minutes] = parts.slice(1).map(Number)
  const [year, day] = iso ? [a, c] : [c, a]
  const date = new Date(0)
  date.setFullYear(year, month - 1, day)
  date.setHours(hours, minutes, 0, 0)
  return formatInput(date, iso ? 'en' : 'ru') === value ? date : new Date(NaN)
}

export function formatRange({ from, to }: ResolvedRange, now: Date, language: LanguageCode, locales?: Readonly<Record<string, string>>): string {
  if (!isValidDate(from) || !isValidDate(to)) return ''
  const sameDay = startOfDay(from).getTime() === startOfDay(to).getTime()
  const date = dateFormatter(language, {
    day: 'numeric', month: 'short',
    year: from.getFullYear() === now.getFullYear() && to.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  }, locales)
  const time = dateFormatter(language, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, locales)
  return `${date.format(from)}, ${time.format(from)} – ${sameDay ? '' : date.format(to) + ', '}${time.format(to)}`
}

export function formatTimeZone(now: Date, language: LanguageCode, locales?: Readonly<Record<string, string>>): string {
  const offset = dateFormatter(language, { timeZoneName: 'longOffset' }, locales)
    .formatToParts(now).find(part => part.type === 'timeZoneName')?.value
  const zone = dateFormatter(language, { timeZoneName: 'short' }, locales)
    .formatToParts(now).find(part => part.type === 'timeZoneName')?.value
  const utc = !offset || /^(GMT|UTC)$/.test(offset) ? 'UTC+00:00' : offset.replace(/^(GMT|UTC)/, 'UTC')
  const name = zone && !/^(?:GMT|UTC)/.test(zone) ? zone : dateFormatter(language, {}, locales).resolvedOptions().timeZone
  return name === 'UTC' ? utc : `${name} · ${utc}`
}
