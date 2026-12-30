import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import {
  BROWSER_TIMEZONE,
  formatDateTimeInTimeZone,
  formatTimeZoneOffset,
  getBrowserTimeZone,
  listAvailableTimeZones,
  resolveTimeZone,
  type LanguageCode,
  type TimezonePreference,
} from '@sintezza/platform-ui-core'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { cn } from './cn'
import { IconButton } from './icon-button'
import { Check, ChevronLeft, ChevronRight, Info, Search } from './icons'
import { Tooltip } from './tooltip'

interface TimezoneTriggerProps {
  preference: TimezonePreference
  language?: LanguageCode
  triggerRef: RefObject<HTMLButtonElement | null>
  onOpen: () => void
}

function useTimezoneClock(preference: TimezonePreference, language?: LanguageCode) {
  const { t, locale } = useUIStrings(language)
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const resolvedTz = resolveTimeZone(preference)
  const liveClock = useMemo(
    () =>
      formatDateTimeInTimeZone(now, {
        locale,
        timeZone: preference,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }),
    [now, locale, preference],
  )
  return { t, now, resolvedTz, liveClock }
}

export function TimezoneTrigger({ preference, triggerRef, onOpen, language }: TimezoneTriggerProps) {
  const { t, now, resolvedTz, liveClock } = useTimezoneClock(preference, language)
  const displayTimezone = preference === BROWSER_TIMEZONE ? t('timezoneLocal') : resolvedTz
  const currentOffset = formatTimeZoneOffset(resolvedTz, now)

  return (
    <div className="flex min-h-7 items-center justify-between gap-2">
      <span className="shrink-0 text-xs font-medium text-muted">{t('accountTime')}</span>
      <div className="min-w-0 [&>span]:max-w-full">
        <Tooltip content={`${resolvedTz} · ${liveClock}`}>
          <button
            ref={triggerRef}
            type="button"
            aria-label={`${displayTimezone}, ${currentOffset}, ${t('timezone')}`}
            onClick={onOpen}
            className="ui-touch-target ui-control-feedback -mr-1.5 inline-flex h-7 min-w-0 max-w-[205px] items-center gap-1.5 rounded-md border border-transparent bg-transparent px-1.5 text-xs font-medium text-text hover:border-line hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <span className="truncate">{displayTimezone}{' '}</span>
            <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted">{currentOffset}</span>
            <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-muted" />
          </button>
        </Tooltip>
      </div>
    </div>
  )
}

interface TimezonePickerProps {
  preference: TimezonePreference
  language?: LanguageCode
  onChange: (next: TimezonePreference) => void
  onBack: () => void
  timeZones?: readonly string[]
}

export function TimezonePicker({ preference, onChange, onBack, language, timeZones }: TimezonePickerProps) {
  const { t, now, resolvedTz, liveClock } = useTimezoneClock(preference, language)
  const [query, setQuery] = useState('')
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const optionRefs = useRef<Map<string, HTMLDivElement>>(new Map())
  const listboxId = useId()
  const browserTz = useMemo(() => getBrowserTimeZone(), [])
  const isBrowser = preference === BROWSER_TIMEZONE
  const browserOffset = useMemo(() => formatTimeZoneOffset(browserTz, now), [browserTz, now])

  const availableZones = useMemo(() => timeZones ?? listAvailableTimeZones(), [timeZones])
  const allZones = useMemo(() => {
    const zones = !isBrowser && (timeZones || !availableZones.includes(resolvedTz))
      ? [resolvedTz, ...availableZones] : availableZones
    const referenceDate = new Date()
    return [...new Set(zones)].filter(zone => zone !== BROWSER_TIMEZONE).map((zone) => {
      const offset = formatTimeZoneOffset(zone, referenceDate)
      return {
        zone,
        offset,
        searchText: `${zone} ${zone.replace(/[/_]/g, ' ')} ${offset}`.toLowerCase(),
      }
    })
  }, [availableZones, isBrowser, resolvedTz, timeZones])

  const [activeIndex, setActiveIndex] = useState(() =>
    isBrowser ? 0 : allZones.findIndex(({ zone }) => zone === resolvedTz) + 1,
  )

  const trimmedQuery = query.trim().toLowerCase()
  const showLocalOption = useMemo(() => {
    if (!trimmedQuery) return true
    const localHaystack = `${t('timezoneLocal')} ${browserTz} ${browserTz.replace(/[/_]/g, ' ')} ${browserOffset} local browser`.toLowerCase()
    return localHaystack.includes(trimmedQuery)
  }, [trimmedQuery, t, browserTz, browserOffset])

  const filteredZones = useMemo(() => {
    if (!trimmedQuery) return allZones
    return allZones.filter((item) => item.searchText.includes(trimmedQuery))
  }, [allZones, trimmedQuery])

  const localOptionId = `${listboxId}-opt-local`
  const visibleOptions = useMemo(() => {
    const items: Array<
      | { kind: 'local'; value: typeof BROWSER_TIMEZONE; id: string; selected: boolean }
      | { kind: 'zone'; value: string; offset: string; id: string; selected: boolean }
    > = []
    if (showLocalOption) {
      items.push({
        kind: 'local',
        value: BROWSER_TIMEZONE,
        id: localOptionId,
        selected: isBrowser,
      })
    }
    for (const { zone, offset } of filteredZones) {
      items.push({
        kind: 'zone',
        value: zone,
        offset,
        id: `${listboxId}-opt-${zone.replace(/[^a-zA-Z0-9_-]/g, '_')}`,
        selected: !isBrowser && resolvedTz === zone,
      })
    }
    return items
  }, [showLocalOption, localOptionId, isBrowser, filteredZones, listboxId, resolvedTz])

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => searchInputRef.current?.focus({ preventScroll: true }))
    return () => window.cancelAnimationFrame(frame)
  }, [])

  const clampedActiveIndex =
    visibleOptions.length === 0 ? -1 : Math.min(Math.max(activeIndex, 0), visibleOptions.length - 1)
  const activeOption = clampedActiveIndex >= 0 ? visibleOptions[clampedActiveIndex] : null

  useEffect(() => {
    if (!activeOption) return
    optionRefs.current.get(activeOption.id)?.scrollIntoView?.({ block: 'nearest' })
  }, [activeOption])

  const selectZone = (next: TimezonePreference) => {
    onChange(next)
    onBack()
  }

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (visibleOptions.length === 0) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((prev) => (prev + 1) % visibleOptions.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((prev) => (prev <= 0 ? visibleOptions.length - 1 : prev - 1))
    } else if (event.key === 'Home') {
      event.preventDefault()
      setActiveIndex(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      setActiveIndex(visibleOptions.length - 1)
    } else if (event.key === 'Enter' && activeOption) {
      event.preventDefault()
      selectZone(activeOption.value)
    }
  }

  const zoneIndexOffset = showLocalOption ? 1 : 0

  return (
    <div data-slot="account-timezone-picker">
      <div className="flex items-center gap-2 border-b border-line px-2 py-2">
        <IconButton
          label={t('back')}
          icon={<ChevronLeft aria-hidden="true" className="size-4" />}
          onClick={onBack}
        />
        <h2 className="min-w-0 flex-1 text-xs font-semibold text-text">{t('timezone')}</h2>
        <span data-slot="account-live-clock" className="shrink-0 font-mono text-xs tabular-nums text-muted">
          {liveClock}
        </span>
      </div>
      <div
        data-slot="account-timezone-search-row"
        className="flex min-h-8 items-center gap-1.5 border-b border-line px-2 focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-focus"
      >
        <Search aria-hidden="true" className="size-3.5 shrink-0 text-faint" />
        <input
          ref={searchInputRef}
          type="search"
          role="combobox"
          aria-expanded="true"
          aria-autocomplete="list"
          aria-controls={listboxId}
          aria-activedescendant={activeOption?.id}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setActiveIndex(0)
          }}
          onKeyDown={handleSearchKeyDown}
          aria-label={t('timezoneSearchLabel')}
          placeholder={t('timezoneSearch')}
          className="ui-touch-target h-8 min-w-0 flex-1 bg-transparent text-xs text-text outline-none placeholder:text-muted"
        />
      </div>
      <div
        id={listboxId}
        role="listbox"
        aria-label={t('timezone')}
        className="flex h-60 max-h-[calc(var(--radix-popover-content-available-height)-88px)] flex-col overflow-y-auto overscroll-contain p-1"
      >
        {showLocalOption && (
          <div
            id={localOptionId}
            ref={(el) => {
              if (el) optionRefs.current.set(localOptionId, el)
              else optionRefs.current.delete(localOptionId)
            }}
            role="option"
            aria-selected={isBrowser}
            data-active={activeOption?.id === localOptionId || undefined}
            onMouseDown={(event) => event.preventDefault()}
            onMouseMove={() => setActiveIndex(0)}
            onClick={() => selectZone(BROWSER_TIMEZONE)}
            className={cn(
              'ui-touch-target ui-control-feedback flex w-full cursor-pointer flex-col justify-center rounded text-left text-xs',
              isBrowser
                ? 'bg-selected font-medium text-accent-text'
                : activeOption?.id === localOptionId
                  ? 'bg-hover text-text'
                  : 'text-text hover:bg-hover',
              activeOption?.id === localOptionId && isBrowser && '[box-shadow:inset_0_0_0_1px_var(--selection-outline)]',
            )}
          >
            <Tooltip
              content={t('timezoneLocalHint', { tz: browserTz })}
              side="right"
              delay={150}
            >
              <span className="flex w-full items-center justify-between gap-2 px-2 py-1.5">
                <span className="min-w-0 flex-1">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate">{t('timezoneLocal')}</span>
                    <Info aria-hidden="true" className="size-3 shrink-0 text-muted" />
                  </span>
                  <span
                    data-slot="timezone-local-resolved"
                    className="block truncate text-[11px] font-normal text-muted"
                  >
                    {browserTz}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
                  <span className="font-mono text-[11px] tabular-nums text-muted">{browserOffset}</span>
                  <Check
                    aria-hidden="true"
                    className={cn('size-3.5 shrink-0 text-accent-text', isBrowser ? 'opacity-100' : 'opacity-0')}
                  />
                </span>
              </span>
            </Tooltip>
          </div>
        )}
        {showLocalOption && filteredZones.length > 0 && (
          <div aria-hidden="true" className="my-1 border-t border-line" />
        )}
        {filteredZones.length === 0 && !showLocalOption ? (
          <div role="option" aria-disabled="true" className="px-2 py-4 text-center text-xs text-muted">{t('noMatches')}</div>
        ) : (
          filteredZones.map(({ zone, offset }, idx) => {
            const optionIndex = zoneIndexOffset + idx
            const optionId = `${listboxId}-opt-${zone.replace(/[^a-zA-Z0-9_-]/g, '_')}`
            const selected = !isBrowser && resolvedTz === zone
            const isActive = activeOption?.id === optionId
            return (
              <div
                key={zone}
                id={optionId}
                ref={(el) => {
                  if (el) optionRefs.current.set(optionId, el)
                  else optionRefs.current.delete(optionId)
                }}
                role="option"
                aria-selected={selected}
                data-active={isActive || undefined}
                onMouseDown={(event) => event.preventDefault()}
                onMouseMove={() => setActiveIndex(optionIndex)}
                onClick={() => selectZone(zone)}
                className={cn(
                  'ui-touch-target ui-control-feedback flex w-full cursor-pointer items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-xs',
                  selected
                    ? 'bg-selected font-medium text-accent-text'
                    : isActive
                      ? 'bg-hover text-text'
                      : 'text-text hover:bg-hover',
                  isActive && selected && '[box-shadow:inset_0_0_0_1px_var(--selection-outline)]',
                )}
              >
                <span className="min-w-0 flex-1 truncate">{zone}</span>
                <span className="flex shrink-0 items-center gap-1.5">
                  <span className="font-mono text-[11px] tabular-nums text-muted">{offset}</span>
                  <Check
                    aria-hidden="true"
                    className={cn('size-3.5 shrink-0 text-accent-text', selected ? 'opacity-100' : 'opacity-0')}
                  />
                </span>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
