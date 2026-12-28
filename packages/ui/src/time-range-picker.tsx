import { useEffect, useId, useState, type KeyboardEvent } from 'react'
import { useUILanguage, useUILanguageControl, useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { translateMessage, type LanguageCode } from '@sintezza/platform-ui-core/messages'
import { Button } from './button'
import { cn } from './cn'
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Clock3 } from './icons'
import { Input } from './input'
import { Popover, type PopoverProps } from './popover'
import { TimeRangeCalendar } from './time-range-calendar'
import {
  absoluteValue, addDays, DAY, defaultTimeRangePresets, formatInput, formatRange, formatTimeZone,
  isBuiltInPreset, isCalendarPreset, isValidDate, parseInput, presetMessages, presetValue, rangeIssue,
  resolveTimeRange, shiftRange, startOfDay, stepForwardAvailableAt, type ResolvedRange, type TimeRangePreset, type TimeRangeValue,
} from './time-range'

export interface TimeRangePickerProps {
  value: TimeRangeValue
  onChange: (value: TimeRangeValue) => void
  presets?: readonly TimeRangePreset[]
  allowFuture?: boolean
  retentionDays?: number
  maxSpanDays?: number
  showStepButtons?: boolean
  recentStorageKey?: string
  align?: PopoverProps['align']
  disabled?: boolean
}

type Translate = ReturnType<typeof useUIStrings>['t']
type Draft = { text: string; date?: Date }

const outline = 'border-[color:color-mix(in_srgb,var(--line-strong),var(--muted)_65%)]'

function presetLabel(id: string, label: TimeRangePreset['label'], language: LanguageCode, t: Translate, fallbackLanguage?: LanguageCode) {
  if (typeof label === 'string') return label
  if (label) return translateMessage({ [id]: label }, language, id, undefined, fallbackLanguage)
  return isBuiltInPreset(id) ? t(presetMessages[id]) : id
}

function readRecent(key: string | undefined): ResolvedRange[] {
  if (!key) return []
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (!Array.isArray(stored)) return []
    return stored.flatMap((item: unknown) => {
      if (!item || typeof item !== 'object' || !('from' in item) || !('to' in item) ||
          typeof item.from !== 'string' || typeof item.to !== 'string') return []
      const range = resolveTimeRange({ kind: 'absolute', from: item.from, to: item.to })
      return range.from < range.to ? [range] : []
    }).slice(0, 3)
  } catch {
    return []
  }
}

function saveRecent(key: string | undefined, range: ResolvedRange) {
  if (!key) return
  const same = (item: ResolvedRange) => item.from.getTime() === range.from.getTime() && item.to.getTime() === range.to.getTime()
  const ranges = [range, ...readRecent(key).filter(item => !same(item))].slice(0, 3)
  try {
    localStorage.setItem(key, JSON.stringify(ranges.map(absoluteValue)))
  } catch {
    // The chosen range still applies when browser storage is unavailable.
  }
}

export function TimeRangePicker({
  value, onChange, presets = defaultTimeRangePresets, allowFuture = false, retentionDays, maxSpanDays,
  showStepButtons = true, recentStorageKey, align = 'start', disabled = false,
}: TimeRangePickerProps) {
  const language = useUILanguage<LanguageCode>()
  const { locales, fallbackLanguage } = useUILanguageControl<LanguageCode>() ?? {}
  const { t } = useUIStrings()
  const [open, setOpen] = useState(false)
  const [clock, refreshClock] = useState(0)
  const now = new Date()
  const range = resolveTimeRange(value, now)
  const preset = value.kind === 'preset' ? presets.find(item => item.id === value.preset) : undefined
  const label = value.kind === 'preset'
    ? presetLabel(value.preset, preset?.label, language, t, fallbackLanguage)
    : formatRange(range, now, language, locales) || t('timeRange')

  useEffect(() => {
    if (disabled) setOpen(false)
  }, [disabled])

  const stepAt = value.kind === 'absolute' && showStepButtons && !disabled && !allowFuture
    ? stepForwardAvailableAt(range)
    : NaN
  useEffect(() => {
    const delay = Math.ceil(stepAt - Date.now())
    if (delay > 0) {
      const timer = window.setTimeout(() => refreshClock(clock + 1), Math.min(delay, 2_147_483_647))
      return () => window.clearTimeout(timer)
    }
  }, [stepAt, clock])

  function canStep(direction: -1 | 1, current: ResolvedRange, now: Date) {
    if (direction === 1 && !allowFuture && now.getTime() < stepForwardAvailableAt(current)) return false
    return rangeIssue(shiftRange(current, direction, now, allowFuture), now, allowFuture, maxSpanDays) === null
  }

  function step(direction: -1 | 1) {
    const now = new Date()
    const current = resolveTimeRange(value, now)
    if (canStep(direction, current, now)) onChange(absoluteValue(shiftRange(current, direction, now, allowFuture)))
  }

  return (
    <div role="group" aria-label={t('timeRange')} className="inline-flex max-w-full items-stretch">
      {showStepButtons && (
        <Button size="sm" variant="outline" aria-label={t('timeRangePrevious')} title={t('timeRangePrevious')}
          className={cn(outline, 'w-7 shrink-0 cursor-pointer rounded-r-none p-0 focus-visible:z-10')}
          disabled={disabled || !canStep(-1, range, now)} onClick={() => step(-1)}>
          <ChevronLeft className="size-4" aria-hidden="true" />
        </Button>
      )}
      <Popover
        label={t('timeRange')}
        align={align}
        open={open && !disabled}
        onOpenChange={setOpen}
        className="w-[36rem] p-0"
        trigger={
          <Button size="sm" variant="outline" disabled={disabled} title={label}
            className={cn(outline, 'min-w-0 cursor-pointer tabular-nums focus-visible:z-10', showStepButtons && '-mx-px rounded-none')}>
            <Clock3 className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{label}</span>
            <ChevronDown className="size-3.5 shrink-0 text-muted" aria-hidden="true" />
          </Button>
        }
      >
        <TimeRangeEditor
          value={value}
          presets={presets}
          allowFuture={allowFuture}
          retentionDays={retentionDays}
          maxSpanDays={maxSpanDays}
          recentStorageKey={recentStorageKey}
          onChange={next => { onChange(next); setOpen(false) }}
        />
      </Popover>
      {showStepButtons && (
        <Button size="sm" variant="outline" aria-label={t('timeRangeNext')} title={t('timeRangeNext')}
          className={cn(outline, 'w-7 shrink-0 cursor-pointer rounded-l-none p-0 focus-visible:z-10')}
          disabled={disabled || !canStep(1, range, now)} onClick={() => step(1)}>
          <ChevronRight className="size-4" aria-hidden="true" />
        </Button>
      )}
    </div>
  )
}

type EditorProps = Pick<TimeRangePickerProps, 'value' | 'onChange' | 'retentionDays' | 'maxSpanDays' | 'recentStorageKey'>
  & { presets: readonly TimeRangePreset[]; allowFuture: boolean }

function TimeRangeEditor({ value, onChange, presets, allowFuture, retentionDays, maxSpanDays, recentStorageKey }: EditorProps) {
  const language = useUILanguage<LanguageCode>()
  const { locales, fallbackLanguage } = useUILanguageControl<LanguageCode>() ?? {}
  const { t } = useUIStrings()
  const now = new Date()
  const id = useId()
  const initialRange = resolveTimeRange(value, now)
  const makeDraft = (date: Date): Draft => ({ date, text: formatInput(date, language) })
  const [from, setFrom] = useState(() => makeDraft(initialRange.from))
  const [to, setTo] = useState(() => makeDraft(initialRange.to))
  const [error, setError] = useState(false)
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [anchor, setAnchor] = useState<Date | null>(null)
  const range = { from: from.date ?? parseInput(from.text), to: to.date ?? parseInput(to.text) }
  const issue = error ? rangeIssue(range, now, allowFuture, maxSpanDays) : null
  const recent = readRecent(recentStorageKey)
  const oldRange = retentionDays !== undefined && range.from.getTime() < now.getTime() - retentionDays * DAY
  const rolling = presets.filter(preset => !isCalendarPreset(preset))
  const calendar = presets.filter(isCalendarPreset)

  function updateDraft(setDraft: (draft: Draft) => void, draft: Draft) {
    setAnchor(null)
    setDraft(draft)
  }

  function apply() {
    if (anchor) return
    if (rangeIssue(range, new Date(), allowFuture, maxSpanDays)) {
      setError(true)
      return
    }
    saveRecent(recentStorageKey, range)
    onChange(absoluteValue(range))
  }

  function onInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
    event.preventDefault()
    event.stopPropagation()
    apply()
  }

  function selectDay(day: Date) {
    if (!anchor) {
      setAnchor(day)
      return
    }
    const first = day < anchor ? day : anchor
    const last = day < anchor ? anchor : day
    const end = new Date(addDays(last, 1).getTime() - 1)
    const now = new Date()
    setFrom(makeDraft(first))
    setTo(makeDraft(!allowFuture && end > now ? now : end))
    setAnchor(null)
  }

  function renderPresets(items: readonly TimeRangePreset[]) {
    return items.map(preset => {
      const next = presetValue(preset)
      const active = value.kind === 'preset' && value.preset === next.preset && value.durationMs === next.durationMs
      const range = resolveTimeRange(next, now)
      const unavailable = rangeIssue(range, now, allowFuture, maxSpanDays)
      return (
        <Button
          key={preset.id}
          size="sm"
          variant="ghost"
          aria-pressed={active}
          disabled={unavailable !== null}
          title={unavailable ? t(unavailable, { days: maxSpanDays ?? 0, format: t('timeRangeInputFormat') }) : undefined}
          className={cn(
            'relative h-auto min-h-7 w-full cursor-pointer justify-start whitespace-normal py-1 text-left text-text',
            active && 'bg-selected font-semibold before:absolute before:inset-y-1 before:left-0 before:w-[3px] before:rounded-full before:bg-accent hover:bg-selected',
          )}
          onClick={() => onChange(next)}
        >
          {presetLabel(preset.id, preset.label, language, t, fallbackLanguage)}
        </Button>
      )
    })
  }

  const renderInput = (name: 'from' | 'to', draft: Draft, setDraft: (draft: Draft) => void) => {
    const invalid = issue === 'timeRangeInvalidDate' ? !isValidDate(range[name]) :
      issue !== null && (issue !== 'timeRangeFuture' || name === 'to')
    return (
      <div className="min-w-0">
        <label htmlFor={`${id}-${name}`} className="mb-1.5 block text-xs font-medium text-muted">
          {t(name === 'from' ? 'timeRangeFrom' : 'timeRangeTo')}
        </label>
        <div className="flex items-center gap-1">
          <Input
            id={`${id}-${name}`}
            className={cn('h-8 min-w-0 px-2 font-mono text-xs tabular-nums focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus', invalid ? 'border-danger' : outline)}
            value={draft.text}
            placeholder={t('timeRangeInputFormat')}
            aria-describedby={`${id}-format${invalid ? ` ${id}-error` : ''}`}
            aria-invalid={invalid || undefined}
            spellCheck={false}
            autoComplete="off"
            onChange={event => updateDraft(setDraft, { text: event.target.value })}
            onKeyDown={onInputKeyDown}
          />
          {name === 'to' && (
            <Button size="sm" variant="ghost" className="shrink-0 cursor-pointer text-text"
              onClick={() => updateDraft(setTo, makeDraft(new Date()))}>
              {t('timeRangeNow')}
            </Button>
          )}
        </div>
      </div>
    )
  }

  return (
    <>
      <div className={cn('grid', presets.length > 0 && 'grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] [@media(max-width:560px)]:grid-cols-1')}>
        <section aria-labelledby={`${id}-custom`} className="min-w-0 space-y-3 p-3">
          <h3 id={`${id}-custom`} className="text-sm font-semibold">{t('timeRangeCustom')}</h3>
          <span id={`${id}-format`} className="sr-only">{t('timeRangeInputFormat')}</span>
          {renderInput('from', from, setFrom)}
          {renderInput('to', to, setTo)}
          {issue && (
            <p id={`${id}-error`} role="alert" className="text-xs text-danger">
              {t(issue, { days: maxSpanDays ?? 0, format: t('timeRangeInputFormat') })}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" className="cursor-pointer" disabled={anchor !== null} onClick={apply}>{t('timeRangeApply')}</Button>
            <Button size="sm" variant="outline" className={cn(outline, 'cursor-pointer')} aria-expanded={calendarOpen} aria-controls={calendarOpen ? `${id}-calendar` : undefined}
              onClick={() => { setAnchor(null); setCalendarOpen(!calendarOpen) }}>
              <CalendarDays className="size-3.5" aria-hidden="true" />
              {t(calendarOpen ? 'timeRangeHideCalendar' : 'timeRangeCalendar')}
            </Button>
          </div>
          {calendarOpen && (
            <div id={`${id}-calendar`}>
              <TimeRangeCalendar range={range} today={startOfDay(now)} anchor={anchor} allowFuture={allowFuture} onDaySelect={selectDay} />
            </div>
          )}
          {recent.length > 0 && (
            <section aria-labelledby={`${id}-recent`} className="space-y-1 border-t border-line pt-2">
              <h4 id={`${id}-recent`} className="text-xs font-medium text-muted">{t('timeRangeRecent')}</h4>
              {recent.map(item => (
                <Button key={`${item.from.getTime()}-${item.to.getTime()}`} size="sm" variant="ghost"
                  className="h-auto min-h-7 w-full cursor-pointer justify-start whitespace-normal py-1 text-left text-text tabular-nums"
                  disabled={rangeIssue(item, now, allowFuture, maxSpanDays) !== null}
                  onClick={() => onChange(absoluteValue(item))}>
                  {formatRange(item, now, language, locales)}
                </Button>
              ))}
            </section>
          )}
        </section>
        {presets.length > 0 && (
          <section aria-labelledby={`${id}-quick`} className="min-w-0 border-l border-line p-3 [@media(max-width:560px)]:border-t [@media(max-width:560px)]:border-l-0">
            <h3 id={`${id}-quick`} className="mb-2 text-sm font-semibold">{t('timeRangeQuick')}</h3>
            {rolling.length > 0 && <div className="grid gap-0.5">{renderPresets(rolling)}</div>}
            {calendar.length > 0 && (
              <div className={cn('space-y-1', rolling.length > 0 && 'mt-2 border-t border-line pt-2')}>
                <h4 className="px-2.5 text-xs font-medium text-muted">{t('timeRangeCalendarPresets')}</h4>
                <div className="grid gap-0.5">{renderPresets(calendar)}</div>
              </div>
            )}
          </section>
        )}
      </div>
      <div className="sticky bottom-0 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-line bg-panel px-3 py-2 text-xs text-muted tabular-nums">
        <span>{formatTimeZone(now, language, locales)}</span>
        {retentionDays !== undefined && (
          <span role="status" className={cn(oldRange && 'text-warn')}>
            {t(oldRange ? 'timeRangePastRetention' : 'timeRangeRetention', { days: retentionDays })}
          </span>
        )}
      </div>
    </>
  )
}
