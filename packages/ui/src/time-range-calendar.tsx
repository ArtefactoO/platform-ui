import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useUILanguage, useUILanguageControl, useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { dateFormatter, type LanguageCode } from '@sintezza/platform-ui-core/messages'
import { Button } from './button'
import { cn } from './cn'
import { ChevronLeft, ChevronRight } from './icons'
import { addDays, calendarMonth, calendarWeekOffset, startOfDay, startOfMonth } from './calendar-date'
import type { ResolvedRange } from './time-range'

interface TimeRangeCalendarProps {
  range: ResolvedRange
  today: Date
  allowFuture: boolean
  anchor: Date | null
  onDaySelect: (date: Date) => void
}

export function TimeRangeCalendar({ range, today, allowFuture, anchor, onDaySelect }: TimeRangeCalendarProps) {
  const language = useUILanguage<LanguageCode>()
  const locales = useUILanguageControl<LanguageCode>()?.locales
  const { t } = useUIStrings()
  const monthId = useId()
  const hintId = useId()
  const [cursor, setCursor] = useState(() => {
    const start = startOfDay(range.from)
    return Number.isFinite(start.getTime()) && (allowFuture || start <= today) ? start : today
  })
  const focusDay = useRef<HTMLButtonElement>(null)
  const moveFocus = useRef(false)
  const baseLanguage = language.toLowerCase().split(/[-_]/)[0]
  const firstWeekday = baseLanguage === 'ru' || baseLanguage === 'uz' ? 1 : 0
  const weekOffset = (date: Date) => calendarWeekOffset(date, firstWeekday)
  const { month, calendarStart, nextMonth, weekCount } = calendarMonth(cursor, firstWeekday)
  const monthLabel = dateFormatter(language, { month: 'long', year: 'numeric' }, locales).format(month)
  const weekdayLabel = dateFormatter(language, { weekday: 'short' }, locales)
  const weekdayName = dateFormatter(language, { weekday: 'long' }, locales)
  const dayLabel = dateFormatter(language, { dateStyle: 'full' }, locales)
  const first = anchor ?? startOfDay(range.from)
  const last = anchor ?? startOfDay(range.to)

  useLayoutEffect(() => {
    if (moveFocus.current) {
      focusDay.current?.focus()
      moveFocus.current = false
    }
  }, [cursor])

  function navigateMonth(direction: -1 | 1) {
    setCursor(startOfMonth(cursor, direction))
  }

  function handleDayKey(event: KeyboardEvent<HTMLButtonElement>, day: Date) {
    let next: Date
    switch (event.key) {
      case 'ArrowLeft': next = addDays(day, -1); break
      case 'ArrowRight': next = addDays(day, 1); break
      case 'ArrowUp': next = addDays(day, -7); break
      case 'ArrowDown': next = addDays(day, 7); break
      case 'Home': next = addDays(day, -weekOffset(day)); break
      case 'End': next = addDays(day, 6 - weekOffset(day)); break
      case 'PageUp':
      case 'PageDown': {
        const month = startOfMonth(day, event.key === 'PageUp' ? -1 : 1)
        const lastDay = addDays(startOfMonth(month, 1), -1).getDate()
        next = addDays(month, Math.min(day.getDate(), lastDay) - 1)
        break
      }
      default: return
    }
    event.preventDefault()
    if (!allowFuture && next > today) next = today
    if (next.getTime() === day.getTime()) return
    moveFocus.current = true
    setCursor(next)
  }

  const navClass = 'size-7 shrink-0 cursor-pointer p-0 text-text'

  return (
    <div className="space-y-1 rounded-md border border-line p-2">
      <div className="flex items-center justify-between gap-1">
        <Button size="sm" variant="ghost" className={navClass} aria-label={t('timeRangePreviousMonth')} onClick={() => navigateMonth(-1)}>
          <ChevronLeft className="size-4" aria-hidden="true" />
        </Button>
        <span id={monthId} aria-live="polite" className="text-center text-xs font-medium first-letter:uppercase">{monthLabel}</span>
        <Button size="sm" variant="ghost" className={navClass} aria-label={t('timeRangeNextMonth')} disabled={!allowFuture && nextMonth > today} onClick={() => navigateMonth(1)}>
          <ChevronRight className="size-4" aria-hidden="true" />
        </Button>
      </div>
      <div role="grid" aria-labelledby={monthId} aria-describedby={hintId} aria-multiselectable="true" className="tabular-nums">
        <div role="row" className="grid grid-cols-7">
          {Array.from({ length: 7 }, (_, index) => {
            const day = addDays(calendarStart, index)
            return <span key={index} role="columnheader" aria-label={weekdayName.format(day)} className="py-1 text-center text-xs text-muted first-letter:uppercase">{weekdayLabel.format(day)}</span>
          })}
        </div>
        {Array.from({ length: weekCount }, (_, week) => (
          <div key={week} role="row" className="grid grid-cols-7">
            {Array.from({ length: 7 }, (_, index) => {
              const day = addDays(calendarStart, week * 7 + index)
              if (day < month || day >= nextMonth) return <div key={index} role="gridcell" />
              const date = day.getTime()
              const current = date === cursor.getTime()
              const isToday = date === today.getTime()
              const selected = day >= first && day <= last
              const isBoundary = selected && (date === first.getTime() || date === last.getTime())
              return (
                <div key={index} role="gridcell" aria-selected={selected}>
                  <Button
                    ref={current ? focusDay : undefined}
                    variant={isBoundary ? 'primary' : 'ghost'}
                    size="sm"
                    className={cn(
                      'min-h-7 min-w-0! w-full cursor-pointer p-0 focus-visible:-outline-offset-2 max-sm:min-h-11',
                      !isBoundary && 'text-text',
                      selected && !isBoundary && 'rounded-none bg-selected hover:bg-hover',
                      isToday && !isBoundary && 'font-semibold ring-1 ring-inset ring-accent',
                      isToday && isBoundary && 'relative font-semibold after:absolute after:bottom-1 after:size-[3px] after:rounded-full after:bg-accent-ink',
                    )}
                    tabIndex={current ? 0 : -1}
                    aria-label={dayLabel.format(day)}
                    aria-current={isToday ? 'date' : undefined}
                    disabled={!allowFuture && day > today}
                    onKeyDown={event => handleDayKey(event, day)}
                    onClick={() => { setCursor(day); onDaySelect(day) }}
                  >
                    {day.getDate()}
                  </Button>
                </div>
              )
            })}
          </div>
        ))}
      </div>
      <p id={hintId} aria-live="polite" className="px-1 text-xs text-muted">{t(anchor ? 'timeRangePickEnd' : 'timeRangePickStart')}</p>
    </div>
  )
}
