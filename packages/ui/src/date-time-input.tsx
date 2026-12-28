import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useUILanguage, useUILanguageControl, useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { dateFormatter, type LanguageCode } from '@sintezza/platform-ui-core/messages'
import { Button } from './button'
import { addDays, calendarMonth, calendarWeekOffset, startOfMonth } from './calendar-date'
import { cn } from './cn'
import { CalendarDays, ChevronLeft, ChevronRight } from './icons'
import { Input } from './input'
import { Popover } from './popover'

export interface DateTimeInputProps {
  /** Wall-clock date and time in YYYY-MM-DDTHH:mm format, or an empty string. */
  value: string
  onChange: (value: string) => void
  /** Reports transitions in text validity. Empty drafts are valid. */
  onDraftValidityChange?: (valid: boolean) => void
  label: string
  id?: string
  min?: string
  max?: string
  /** IANA time zone for the initial calendar date and time. Defaults to the browser's zone. */
  timeZone?: string
  /** Visible time zone label. Defaults to timeZone when supplied. */
  timeZoneLabel?: string
  disabled?: boolean
  invalid?: boolean
  required?: boolean
  describedBy?: string
  placeholder?: string
  className?: string
}

const dateTimePattern = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)$/
const firstDay = new Date('0001-01-01T00:00Z')
const lastDay = new Date('9999-12-31T00:00Z')
const dayOffsets = new Map([['ArrowLeft', -1], ['ArrowRight', 1], ['ArrowUp', -7], ['ArrowDown', 7]])

function dayValue(day: Date): string {
  return day.toISOString().slice(0, 10)
}

function dateTimeParts(value: string) {
  const match = dateTimePattern.exec(value)
  if (!match) return undefined
  const [, date, hours, minutes] = match
  // UTC dates are calendar coordinates. The public value stays a wall-clock time.
  const day = new Date(`${date}T00:00Z`)
  if (!(day >= firstDay && day <= lastDay) || dayValue(day) !== date) return undefined
  return { day, hours, minutes }
}

function fromText(text: string): string {
  const value = text.trim()
  const date = /^(\d{2})\.(\d{2})\.(\d{4}),?\s+(\d{2}:\d{2})$/.exec(value)
  return date ? `${date[3]}-${date[2]}-${date[1]}T${date[4]}` : value.replace(' ', 'T')
}

function toText(value: string, language: string): string {
  if (!dateTimeParts(value)) return value
  const date = value.slice(0, 10)
  const [year, month, day] = date.split('-')
  return `${language === 'ru' ? `${day}.${month}.${year}` : date} ${value.slice(11)}`
}

function currentValue(timeZone: string | undefined, now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now)
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(item => item.type === type)?.value ?? ''
  return `${part('year').padStart(4, '0')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}`
}

export function DateTimeInput({
  value, onChange, onDraftValidityChange, label, id, min, max, timeZone, timeZoneLabel = timeZone,
  disabled, invalid, required, describedBy, placeholder, className,
}: DateTimeInputProps) {
  const { t } = useUIStrings()
  const language = useUILanguage<LanguageCode>()
  const locales = useUILanguageControl<LanguageCode>()?.locales
  const inputRef = useRef<HTMLInputElement>(null)
  const fieldId = useId()
  const monthId = useId()
  const errorId = `${fieldId}-error`
  const zoneId = timeZoneLabel ? `${fieldId}-zone` : undefined
  const minimum = min && dateTimeParts(min) ? min : undefined
  const maximum = max && dateTimeParts(max) ? max : undefined
  const lowerDay = minimum ? new Date(`${minimum.slice(0, 10)}T00:00Z`) : firstDay
  const upperDay = maximum ? new Date(`${maximum.slice(0, 10)}T00:00Z`) : lastDay
  const [draftText, setDraftText] = useState<{ value: string; text: string } | null>(null)
  if (draftText !== null && draftText.value !== value) setDraftText(null)

  const [touched, setTouched] = useState(false)
  const text = draftText?.value === value ? draftText.text : toText(value, language)
  const inputCandidate = fromText(text)
  const inRange = (candidate: string) => (!minimum || candidate >= minimum) && (!maximum || candidate <= maximum)
  const rangeError = minimum && maximum
    ? t('dateTimeRange', { min: toText(minimum, language), max: toText(maximum, language) })
    : minimum ? t('dateTimeRangeMin', { min: toText(minimum, language) })
      : maximum ? t('dateTimeRangeMax', { max: toText(maximum, language) })
        : t('dateTimeOutOfRange')
  const invalidDate = inputCandidate !== '' && !dateTimeParts(inputCandidate)
  const outOfRange = inputCandidate !== '' && !inRange(inputCandidate)
  const draftValid = !invalidDate && !outOfRange
  const previousDraftValid = useRef(draftValid)
  const inputError = invalidDate ? t('dateTimeInvalid', { format: t('timeRangeInputFormat') }) : outOfRange ? rangeError : ''
  const visibleError = touched && !disabled && inputError

  useLayoutEffect(() => {
    inputRef.current?.setCustomValidity(inputError || '')
  }, [inputError])

  useLayoutEffect(() => {
    if (previousDraftValid.current === draftValid) return
    previousDraftValid.current = draftValid
    onDraftValidityChange?.(draftValid)
  }, [draftValid, onDraftValidityChange])

  function changeText(next: string) {
    const candidate = fromText(next)
    if (candidate === '' || (dateTimeParts(candidate) && inRange(candidate))) {
      setDraftText(null)
      onChange(candidate)
    } else {
      setDraftText({ value, text: next })
    }
  }

  const [draft, setDraft] = useState<ReturnType<typeof makeDraft> | null>(null)
  if (disabled && draft !== null) setDraft(null)
  const dayButton = useRef<HTMLButtonElement>(null)
  const moveFocus = useRef(false)
  const cursor = draft?.cursor

  function makeDraft() {
    const now = currentValue(timeZone)
    const today = dateTimeParts(now)!.day
    const base = dateTimeParts(value) ? value : now
    const selected = dateTimeParts(minimum && base < minimum ? minimum : maximum && base > maximum ? maximum : base)!
    return { ...selected, today, cursor: selected.day }
  }

  useLayoutEffect(() => {
    if (moveFocus.current) dayButton.current?.focus()
    moveFocus.current = false
  }, [cursor])

  function choose(candidate: string) {
    setDraftText(null)
    setDraft(null)
    onChange(candidate)
  }

  const firstWeekday = 1
  const calendar = draft && calendarMonth(draft.cursor, firstWeekday, 'utc')
  const dayFormat = dateFormatter(language, { dateStyle: 'full', timeZone: 'UTC' }, locales)
  const monthFormat = dateFormatter(language, { month: 'long', year: 'numeric', timeZone: 'UTC' }, locales)
  const weekdayFormat = dateFormatter(language, { weekday: 'short', timeZone: 'UTC' }, locales)
  const weekdayName = dateFormatter(language, { weekday: 'long', timeZone: 'UTC' }, locales)
  const candidate = draft ? `${dayValue(draft.day)}T${draft.hours.padStart(2, '0')}:${draft.minutes.padStart(2, '0')}` : ''
  const invalidTime = draft !== null && (Number(draft.hours) > 23 || Number(draft.minutes) > 59)
  const completeTime = Boolean(draft?.hours && draft.minutes && !invalidTime)
  const canApply = completeTime && inRange(candidate)
  const navClass = 'size-7 shrink-0 p-0'

  function move(day: Date, focus: boolean, select = false) {
    const next = day < lowerDay ? lowerDay : day > upperDay ? upperDay : day
    if (focus && next.getTime() !== cursor?.getTime()) moveFocus.current = true
    setDraft(current => current && { ...current, cursor: next, day: select ? next : current.day })
  }

  function handleDayKey(event: KeyboardEvent<HTMLButtonElement>, day: Date) {
    const offset = dayOffsets.get(event.key)
    let next: Date
    if (offset !== undefined) next = addDays(day, offset, 'utc')
    else if (event.key === 'Home' || event.key === 'End') {
      const weekStart = calendarWeekOffset(day, firstWeekday, 'utc')
      next = addDays(day, event.key === 'Home' ? -weekStart : 6 - weekStart, 'utc')
    } else if (event.key === 'PageUp' || event.key === 'PageDown') {
      const delta = (event.key === 'PageUp' ? -1 : 1) * (event.shiftKey ? 12 : 1)
      const month = startOfMonth(day, delta, 'utc')
      const { days } = calendarMonth(month, firstWeekday, 'utc')
      next = addDays(month, Math.min(day.getUTCDate(), days) - 1, 'utc')
    } else return
    event.preventDefault()
    move(next, true)
  }

  return (
    <div className={cn('min-w-0', className)}>
      {zoneId && <p id={zoneId} className="mb-1 text-xs text-muted">{timeZoneLabel}</p>}
      <div className="flex items-center gap-1">
        <Input
          ref={inputRef}
          id={id}
          type="text"
          value={text}
          onChange={event => changeText(event.target.value)}
          onBlur={() => setTouched(true)}
          autoComplete="off"
          disabled={disabled}
          required={required}
          placeholder={placeholder ?? t('timeRangeInputFormat')}
          aria-label={label}
          aria-describedby={[describedBy, zoneId, visibleError && errorId].filter(Boolean).join(' ') || undefined}
          aria-invalid={invalid || Boolean(visibleError) || undefined}
          className="min-w-0 tabular-nums aria-invalid:border-danger"
        />
        <Popover
          open={draft !== null && !disabled}
          onOpenChange={open => setDraft(open ? makeDraft() : null)}
          label={t('dateTimeChoose')}
          align="end"
          collisionPadding={4}
          className="w-[20.5rem] p-1 max-[330px]:border-0 max-[330px]:p-0"
          trigger={
            <Button variant="outline" aria-label={t('dateTimeOpenCalendar')} disabled={disabled} className="size-9 shrink-0 p-0">
              <CalendarDays className="size-4" aria-hidden="true" />
            </Button>
          }
          onOpenAutoFocus={event => {
            if (dayButton.current) {
              event.preventDefault()
              dayButton.current.focus()
            }
          }}
        >
          {draft && calendar && (
            <>
              <div className="flex items-center justify-between gap-1 p-1">
                <Button size="sm" variant="ghost" className={navClass} aria-label={t('timeRangePreviousMonth')}
                  disabled={calendar.month <= lowerDay} onClick={() => move(startOfMonth(calendar.month, -1, 'utc'), false)}>
                  <ChevronLeft className="size-4" aria-hidden="true" />
                </Button>
                <span id={monthId} aria-live="polite" className="text-center text-sm font-medium first-letter:uppercase">{monthFormat.format(calendar.month)}</span>
                <Button size="sm" variant="ghost" className={navClass} aria-label={t('timeRangeNextMonth')}
                  disabled={calendar.nextMonth > upperDay} onClick={() => move(calendar.nextMonth, false)}>
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Button>
              </div>
              <div role="grid" aria-labelledby={monthId} className="overflow-x-auto tabular-nums">
                <div role="row" className="grid grid-cols-7 max-sm:min-w-[308px] [@media(pointer:coarse)]:min-w-[308px]">
                  {Array.from({ length: 7 }, (_, index) => {
                    const day = addDays(calendar.calendarStart, index, 'utc')
                    return <span key={index} role="columnheader" aria-label={weekdayName.format(day)} className="py-1 text-center text-xs text-muted first-letter:uppercase">{weekdayFormat.format(day)}</span>
                  })}
                </div>
                {Array.from({ length: calendar.weekCount }, (_, week) => (
                  <div key={week} role="row" className="grid grid-cols-7 max-sm:min-w-[308px] [@media(pointer:coarse)]:min-w-[308px]">
                    {Array.from({ length: 7 }, (_, index) => {
                      const day = addDays(calendar.calendarStart, week * 7 + index, 'utc')
                      if (day < calendar.month || day >= calendar.nextMonth) return <div key={index} role="gridcell" />
                      const active = day.getTime() === draft.cursor.getTime()
                      const selected = day.getTime() === draft.day.getTime()
                      const today = day.getTime() === draft.today.getTime()
                      return (
                        <div key={index} role="gridcell" aria-selected={selected}>
                          <Button
                            ref={active ? dayButton : undefined}
                            variant={selected ? 'primary' : 'ghost'}
                            size="sm"
                            className={cn('w-full p-0 focus-visible:-outline-offset-2', !selected && 'text-text', today && !selected && 'ring-1 ring-inset ring-accent')}
                            tabIndex={active ? 0 : -1}
                            aria-label={dayFormat.format(day)}
                            aria-current={today ? 'date' : undefined}
                            disabled={day < lowerDay || day > upperDay}
                            onKeyDown={event => handleDayKey(event, day)}
                            onClick={() => move(day, true, true)}
                          >
                            {day.getUTCDate()}
                          </Button>
                        </div>
                      )
                    })}
                  </div>
                ))}
              </div>
              <div className="mt-1 grid grid-cols-2 gap-2 border-t border-line p-2"
                onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); if (canApply) choose(candidate) } }}>
                {(['hours', 'minutes'] as const).map(field => (
                  <label key={field} className="grid gap-1 text-xs text-muted">
                    {t(field === 'hours' ? 'dateTimeHours' : 'dateTimeMinutes')}
                    <Input value={draft[field]} inputMode="numeric" maxLength={2} placeholder="00"
                      aria-invalid={Number(draft[field]) > (field === 'hours' ? 23 : 59) || undefined}
                      className="text-center tabular-nums"
                      onChange={event => {
                        const next = event.target.value.replace(/\D/g, '').slice(0, 2)
                        setDraft(current => current && { ...current, [field]: next })
                      }}
                    />
                  </label>
                ))}
              </div>
              {(invalidTime || (completeTime && !canApply)) && (
                <p className="px-2 text-sm text-danger" role="alert">{invalidTime ? t('dateTimeInvalidTime') : rangeError}</p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-1 p-2 pt-1">
                <div className="flex flex-wrap gap-1">
                  <Button size="sm" variant="ghost" disabled={draft.today < lowerDay || draft.today > upperDay} onClick={() => move(draft.today, false, true)}>
                    {t('dateTimeToday')}
                  </Button>
                  {!required && <Button size="sm" variant="ghost" onClick={() => choose('')}>{t('clear')}</Button>}
                </div>
                <Button size="sm" disabled={!canApply} onClick={() => choose(candidate)}>{t('apply')}</Button>
              </div>
            </>
          )}
        </Popover>
      </div>
      {visibleError && <p id={errorId} className="mt-1 text-sm text-danger" role="alert">{visibleError}</p>}
    </div>
  )
}
