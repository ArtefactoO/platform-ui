import {
  forwardRef,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { Popover as PopoverPrimitive, RadioGroup } from 'radix-ui'
import {
  BROWSER_TIMEZONE,
  formatDateTimeInTimeZone,
  formatTimeZoneOffset,
  getBrowserTimeZone,
  getTimeZoneBadgeLabel,
  listAvailableTimeZones,
  palettes,
  resolveTimeZone,
  themeTokensByContrast,
  useOptionalTimezone,
  type CustomTheme,
  type Language,
  type PaletteId,
  type ThemeContrast,
  type ThemePreference,
  type TimezonePreference,
} from '@artefactoo/platform-ui-core'
import { languages as defaultLanguages, useUILanguage, useUILanguageControl, useUIStrings } from '@artefactoo/platform-ui-core/i18n'
import { AboutDialog, type AboutDialogProps } from './about-dialog'
import { Button } from './button'
import { cn } from './cn'
import { CustomThemeEditor } from './custom-theme-editor'
import { Dialog } from './dialog'
import { IconButton } from './icon-button'
import {
  Check,
  ChevronDown,
  ChevronsUpDown,
  Globe2,
  Info,
  LogOut,
  Monitor,
  Moon,
  Search,
  Sun,
} from './icons'
import { useModalPopoverPortal } from './modal-popover-portal'
import { usePopoverSurfaceExit } from './popover-motion'
import { Select } from './select'
import { Tabs } from './tabs'
import { createThemeController, currentTheme, initTheme, runThemeTransition, type ThemeControllerOptions } from './theme'
import { Tooltip } from './tooltip'

export interface AccountMenuUser {
  name: string
  email?: string
  role?: string
  initials?: string
}

export interface AccountMenuAction {
  id?: string
  label: ReactNode
  icon?: ReactNode
  onSelect: () => void
  disabled?: boolean
  tone?: 'default' | 'danger'
}

export type AccountMenuPlacement = 'sidebar' | 'topbar'

export interface AccountTriggerProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  user: AccountMenuUser
  placement?: AccountMenuPlacement
  timezoneBadge?: string | null
  open?: boolean
}

export interface AccountMenuProps {
  user: AccountMenuUser
  placement?: AccountMenuPlacement
  themeOptions?: ThemeControllerOptions
  language?: Language
  languages?: readonly Language[]
  onLanguageChange?: (language: Language) => void
  timezone?: TimezonePreference
  onTimezoneChange?: (preference: TimezonePreference) => void
  showTimezone?: boolean
  preferencesSlot?: ReactNode
  actions?: readonly AccountMenuAction[]
  about?: Omit<AboutDialogProps, 'open' | 'onClose'> | (() => void)
  onLogout?: () => void | Promise<void>
  onBeforeLogout?: () => boolean
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  triggerClassName?: string
  contentClassName?: string
}

export function getUserInitials(name: string, explicitInitials?: string): string {
  const custom = explicitInitials?.trim()
  if (custom) return custom.slice(0, 2).toUpperCase()
  const cleaned = name.trim()
  if (!cleaned) return '?'
  const beforeAt = cleaned.includes('@') ? cleaned.split('@')[0] : cleaned
  const tokens = beforeAt
    .split(/[\s._-]+/)
    .map((part) => part.trim())
    .filter(Boolean)
  if (tokens.length >= 2) {
    return (Array.from(tokens[0])[0] + Array.from(tokens[1])[0]).toUpperCase()
  }
  const chars = Array.from(tokens[0] ?? cleaned)
  return chars.slice(0, 2).join('').toUpperCase()
}

function AvatarBadge({ initials, size = 'sm' }: { initials: string; size?: 'sm' | 'md' }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 select-none items-center justify-center rounded-md bg-panel2 font-semibold text-text',
        size === 'md' ? 'size-9 text-xs' : 'size-7 text-[11px]',
      )}
    >
      {initials}
    </span>
  )
}

export const AccountTrigger = forwardRef<HTMLButtonElement, AccountTriggerProps>(
  function AccountTrigger(
    { user, placement = 'topbar', timezoneBadge, open, className, type, ...rest },
    ref,
  ) {
    const initials = getUserInitials(user.name, user.initials)
    const isSidebar = placement === 'sidebar'

    return (
      <button
        ref={ref}
        type={type ?? 'button'}
        data-slot="account-trigger"
        data-placement={placement}
        data-state={open ? 'open' : 'closed'}
        className={cn(
          'ui-touch-target ui-control-feedback inline-flex min-w-0 items-center gap-2 rounded-md border text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:pointer-events-none disabled:opacity-50',
          isSidebar
            ? 'w-full border-transparent bg-transparent px-2 py-1.5 hover:border-line hover:bg-hover data-[state=open]:border-line-strong data-[state=open]:bg-selected'
            : 'h-9 max-w-[16rem] border-line-strong bg-transparent px-2 py-1 hover:bg-panel2 data-[state=open]:bg-selected',
          className,
        )}
        {...rest}
      >
        <AvatarBadge initials={initials} size="sm" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium leading-4 text-text">{user.name}</span>
          {isSidebar && user.role && (
            <span className="mt-0.5 block truncate text-xs leading-4 text-muted">{user.role}</span>
          )}
        </span>
        {timezoneBadge && (
          <span
            data-slot="account-timezone-badge"
            className="shrink-0 rounded border border-line-strong bg-panel2 px-1.5 py-0.5 font-mono text-[11px] leading-none tabular-nums text-muted"
          >
            {timezoneBadge}
          </span>
        )}
        {isSidebar ? (
          <ChevronsUpDown aria-hidden="true" className="size-4 shrink-0 text-muted" />
        ) : (
          <ChevronDown aria-hidden="true" className="size-3.5 shrink-0 text-muted" />
        )}
      </button>
    )
  },
)

const SCHEME_OPTIONS = [
  { value: 'system', labelKey: 'accountThemeAuto', Icon: Monitor },
  { value: 'light', labelKey: 'accountThemeLight', Icon: Sun },
  { value: 'dark', labelKey: 'accountThemeDark', Icon: Moon },
] as const satisfies readonly { value: ThemePreference; labelKey: 'accountThemeAuto' | 'accountThemeLight' | 'accountThemeDark'; Icon: typeof Monitor }[]

const CONTRAST_OPTIONS = [
  { value: 'soft', labelKey: 'themeContrastSoft' },
  { value: 'balanced', labelKey: 'accountContrastBalanced' },
  { value: 'high', labelKey: 'themeContrastHigh' },
] as const satisfies readonly { value: ThemeContrast; labelKey: 'themeContrastSoft' | 'accountContrastBalanced' | 'themeContrastHigh' }[]

function InlineRadioGroup<T extends string>({
  label,
  value,
  onValueChange,
  items,
}: {
  label: string
  value: T
  onValueChange: (next: T) => void
  items: readonly { value: T; label: ReactNode; icon?: ReactNode }[]
}) {
  return (
    <RadioGroup.Root
      aria-label={label}
      value={value}
      onValueChange={(next) => onValueChange(next as T)}
      className="grid auto-cols-fr grid-flow-col gap-0.5 rounded-md bg-bg p-0.5"
    >
      {items.map((item) => (
        <RadioGroup.Item
          key={item.value}
          value={item.value}
          className="ui-touch-target ui-control-feedback inline-flex min-h-7 min-w-0 items-center justify-center gap-1 rounded border border-transparent px-1.5 py-1 text-xs font-medium text-muted hover:bg-hover hover:text-text focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus data-[state=checked]:border-line data-[state=checked]:bg-panel data-[state=checked]:font-semibold data-[state=checked]:text-text [html[data-theme=dark]_&]:data-[state=checked]:bg-panel2"
        >
          {item.icon}
          <span className="truncate">{item.label}</span>
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  )
}

const preferenceSelectClassName = 'ui-touch-target ui-control-feedback h-8 gap-2 border-line bg-bg px-2.5 text-xs text-text hover:bg-hover'

interface TimezoneSelectorProps {
  preference: TimezonePreference
  onChange: (next: TimezonePreference) => void
  popoverOpen: boolean
  listOpen: boolean
  onListOpenChange: (open: boolean) => void
}

function TimezoneSelector({
  preference,
  onChange,
  popoverOpen,
  listOpen,
  onListOpenChange,
}: TimezoneSelectorProps) {
  const { t, locale } = useUIStrings()
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const [now, setNow] = useState(() => new Date())
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const optionRefs = useRef<Map<string, HTMLDivElement>>(new Map())
  const panelId = useId()
  const listboxId = useId()

  useEffect(() => {
    if (!popoverOpen) {
      onListOpenChange(false)
      setQuery('')
      return
    }
    setNow(new Date())
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [popoverOpen, onListOpenChange])

  const browserTz = useMemo(() => getBrowserTimeZone(), [])
  const resolvedTz = resolveTimeZone(preference)
  const isBrowser = preference === BROWSER_TIMEZONE
  const browserOffset = useMemo(() => formatTimeZoneOffset(browserTz, now), [browserTz, now])
  const currentOffset = useMemo(() => formatTimeZoneOffset(resolvedTz, now), [resolvedTz, now])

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

  const allZones = useMemo(() => {
    const referenceDate = new Date()
    return listAvailableTimeZones().map((zone) => {
      const offset = formatTimeZoneOffset(zone, referenceDate)
      return {
        zone,
        offset,
        searchText: `${zone} ${zone.replace(/[/_]/g, ' ')} ${offset}`.toLowerCase(),
      }
    })
  }, [])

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
    if (!listOpen) {
      setQuery('')
      setActiveIndex(0)
      return
    }
    const selectedIdx = visibleOptions.findIndex((item) => item.selected)
    setActiveIndex(selectedIdx >= 0 ? selectedIdx : 0)
    const frame = window.requestAnimationFrame(() => searchInputRef.current?.focus())
    return () => window.cancelAnimationFrame(frame)
    // Only reset initial active option and focus when the panel opens/closes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listOpen])

  const clampedActiveIndex =
    visibleOptions.length === 0 ? -1 : Math.min(Math.max(activeIndex, 0), visibleOptions.length - 1)
  const activeOption = clampedActiveIndex >= 0 ? visibleOptions[clampedActiveIndex] : null

  useEffect(() => {
    if (!listOpen || !activeOption) return
    optionRefs.current.get(activeOption.id)?.scrollIntoView?.({ block: 'nearest' })
  }, [listOpen, activeOption])

  const closeList = () => {
    onListOpenChange(false)
    setQuery('')
    window.requestAnimationFrame(() => triggerRef.current?.focus())
  }

  const selectZone = (next: TimezonePreference) => {
    onChange(next)
    closeList()
  }

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      onListOpenChange(false)
      setQuery('')
      triggerRef.current?.focus()
      return
    }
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

  const handlePanelKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      onListOpenChange(false)
      setQuery('')
      triggerRef.current?.focus()
    }
  }

  const displayTimezone = isBrowser ? t('timezoneLocal') : resolvedTz
  const disclosureLabel = `${displayTimezone}, ${currentOffset}, ${t('timezone')}`
  const zoneIndexOffset = showLocalOption ? 1 : 0

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted">{t('accountTime')}</span>
        <span
          data-slot="account-live-clock"
          className="font-mono text-xs tabular-nums text-text"
        >
          {liveClock}
        </span>
      </div>
      <button
        ref={triggerRef}
        type="button"
        aria-label={disclosureLabel}
        aria-expanded={listOpen}
        aria-controls={listOpen ? panelId : undefined}
        onClick={() => onListOpenChange(!listOpen)}
        className={cn(
          'flex w-full items-center justify-between rounded-md border text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
          preferenceSelectClassName,
        )}
      >
        <span className="flex min-w-0 flex-1 items-center gap-1.5">
          <Globe2 aria-hidden="true" className="size-3.5 shrink-0 text-muted" />
          <span className="truncate font-medium">{displayTimezone}</span>
        </span>
        <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted">
          {currentOffset}
        </span>
        <ChevronsUpDown aria-hidden="true" className="size-3.5 shrink-0 text-muted" />
      </button>

      {listOpen && (
        <div
          id={panelId}
          data-slot="account-timezone-picker"
          onKeyDown={handlePanelKeyDown}
          className="overflow-hidden rounded-md border border-line-strong bg-panel shadow-[var(--elevation-1)]"
        >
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
              className="ui-touch-target h-8 min-w-0 flex-1 bg-transparent text-xs text-text outline-none placeholder:text-faint"
            />
          </div>
          <div
            id={listboxId}
            role="listbox"
            aria-label={t('timezone')}
            className="flex max-h-48 flex-col overflow-y-auto overscroll-contain p-1"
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
              <div className="px-2 py-4 text-center text-xs text-muted">{t('noMatches')}</div>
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
      )}
    </div>
  )
}

export function AccountMenu({
  user,
  placement = 'topbar',
  themeOptions,
  language: explicitLanguage,
  languages = defaultLanguages,
  onLanguageChange,
  timezone: explicitTimezone,
  onTimezoneChange,
  showTimezone = true,
  preferencesSlot,
  actions,
  about,
  onLogout,
  onBeforeLogout,
  open: controlledOpen,
  defaultOpen,
  onOpenChange,
  triggerClassName,
  contentClassName,
}: AccountMenuProps) {
  const { t } = useUIStrings()
  const uiLanguage = useUILanguage()
  const languageControl = useUILanguageControl()
  const timezoneContext = useOptionalTimezone()
  const { trigger, triggerRef, container } = useModalPopoverPortal()
  const surfaceExit = usePopoverSurfaceExit(trigger)
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen ?? false)
  const open = controlledOpen ?? uncontrolledOpen
  const setOpen = (next: boolean) => {
    if (controlledOpen === undefined) setUncontrolledOpen(next)
    onOpenChange?.(next)
  }

  const { paletteStorageKey, themeStorageKey, contrastStorageKey, defaultPalette, customThemeStorageKey, cookieDomain } = themeOptions ?? {}
  const normalizedThemeOptions = useMemo<ThemeControllerOptions | null>(
    () => paletteStorageKey !== undefined && themeStorageKey !== undefined
      ? { paletteStorageKey, themeStorageKey, contrastStorageKey, defaultPalette, customThemeStorageKey, cookieDomain }
      : null,
    [paletteStorageKey, themeStorageKey, contrastStorageKey, defaultPalette, customThemeStorageKey, cookieDomain],
  )
  const controller = useMemo(
    () => normalizedThemeOptions ? createThemeController(normalizedThemeOptions) : null,
    [normalizedThemeOptions],
  )
  const [preferences, setPreferences] = useState(() =>
    controller ? controller.readPreferences() : null,
  )
  const [customTheme, setCustomTheme] = useState<CustomTheme | null>(() =>
    controller ? controller.readCustomTheme() : null,
  )
  const [editor, setEditor] = useState<CustomTheme | null>(null)
  const [aboutOpen, setAboutOpen] = useState(false)
  const [timezoneListOpen, setTimezoneListOpen] = useState(false)
  const [confirmingLogout, setConfirmingLogout] = useState(false)
  const [logoutPending, setLogoutPending] = useState(false)
  const pendingDialogRef = useRef<'custom-theme' | 'about' | null>(null)
  const pendingActionRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    return () => {
      const pending = pendingActionRef.current
      if (pending) {
        pendingActionRef.current = null
        queueMicrotask(pending)
      }
    }
  }, [])

  useEffect(() => {
    if (!normalizedThemeOptions || !controller) return
    const dispose = initTheme(normalizedThemeOptions)
    setPreferences(controller.readPreferences())
    setCustomTheme(controller.readCustomTheme())
    return dispose
  }, [controller, normalizedThemeOptions])

  useEffect(() => {
    if (!open) {
      setConfirmingLogout(false)
      return
    }
    if (controller) {
      setPreferences(controller.readPreferences())
      setCustomTheme(controller.readCustomTheme())
    }
  }, [open, controller])

  const activeLanguage: Language = explicitLanguage ?? languageControl?.language ?? uiLanguage
  const changeLanguage = onLanguageChange ?? languageControl?.setLanguage ?? null
  const languageItems = languages.map((value) => ({ value, label: value.toUpperCase() }))
  const hasLanguageControl = changeLanguage !== null && languageItems.length > 0

  const activeTimezone: TimezonePreference | null = showTimezone
    ? (explicitTimezone ?? timezoneContext?.preference ?? null)
    : null
  const changeTimezone = showTimezone
    ? (onTimezoneChange ?? timezoneContext?.setPreference ?? null)
    : null
  const hasTimezoneControl = showTimezone && activeTimezone !== null && changeTimezone !== null

  const timezoneBadge = hasTimezoneControl
    ? getTimeZoneBadgeLabel(activeTimezone)
    : null

  const resolvedThemeMode = currentTheme()
  const choosePreset = (palette: PaletteId, origin: HTMLElement | MouseEvent | null = document.activeElement instanceof HTMLElement ? document.activeElement : null) => {
    if (!controller) return
    runThemeTransition(() => {
      controller.applyPalette(palette)
      setCustomTheme(null)
      setPreferences((current) => (current ? { ...current, palette } : controller.readPreferences()))
    }, origin)
  }

  const isSidebar = placement === 'sidebar'
  const initials = getUserInitials(user.name, user.initials)
  const triggerAriaLabel = [
    user.name,
    isSidebar ? user.role : undefined,
    timezoneBadge,
    t('accountMenu'),
  ]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(', ')
  const hasPreferences = Boolean(controller || hasLanguageControl || hasTimezoneControl || preferencesSlot)
  const hasFooter = Boolean(actions?.length || onLogout)
  const aboutObject = about && typeof about === 'object' ? about : null

  const runActionAfterClose = (callback: () => void) => {
    if (!open) {
      queueMicrotask(callback)
      return
    }
    pendingActionRef.current = callback
    setOpen(false)
  }

  const handleLogoutClick = async () => {
    if (!onLogout || logoutPending) return
    if (!confirmingLogout) {
      if (onBeforeLogout && onBeforeLogout() === false) return
      setConfirmingLogout(true)
      return
    }
    setLogoutPending(true)
    try {
      await onLogout()
      setConfirmingLogout(false)
      setOpen(false)
    } finally {
      setLogoutPending(false)
    }
  }

  return (
    <>
      <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
        <PopoverPrimitive.Trigger asChild ref={triggerRef}>
          <AccountTrigger
            user={user}
            placement={placement}
            timezoneBadge={timezoneBadge}
            open={open}
            aria-label={triggerAriaLabel}
            aria-haspopup="dialog"
            aria-expanded={open}
            className={triggerClassName}
          />
        </PopoverPrimitive.Trigger>
        <PopoverPrimitive.Portal container={container}>
          <PopoverPrimitive.Content
            ref={surfaceExit.ref}
            side={isSidebar ? 'top' : 'bottom'}
            align={isSidebar ? 'start' : 'end'}
            sideOffset={6}
            collisionPadding={8}
            aria-label={t('accountMenu')}
            aria-modal={false}
            data-slot="account-menu-content"
            data-modal-popover={container ? '' : undefined}
            onOpenAutoFocus={(event) => {
              // Keep the header tooltip closed until About is reached by Tab or hover.
              if (about && event.target instanceof HTMLElement) {
                event.preventDefault()
                event.target.focus({ preventScroll: true })
              }
            }}
            onEscapeKeyDown={(event) => {
              if (!timezoneListOpen) return
              event.preventDefault()
              setTimezoneListOpen(false)
            }}
            onCloseAutoFocus={(event) => {
              const target = pendingDialogRef.current
              const pendingAction = pendingActionRef.current
              if (!target && !pendingAction) {
                surfaceExit.onCloseAutoFocus(event)
                return
              }
              pendingDialogRef.current = null
              pendingActionRef.current = null
              event.preventDefault()
              trigger?.focus({ preventScroll: true })
              if (target === 'custom-theme' && preferences) {
                queueMicrotask(() =>
                  setEditor(
                    customTheme ?? {
                      accent: themeTokensByContrast[preferences.contrast][preferences.palette].dark.accent,
                    },
                  ),
                )
              } else if (target === 'about') {
                queueMicrotask(() => setAboutOpen(true))
              } else if (pendingAction) {
                queueMicrotask(pendingAction)
              }
            }}
            className={cn(
              'ui-popover-surface z-[60] max-h-[var(--radix-popover-content-available-height)] w-[312px] max-w-[min(312px,calc(100vw-16px))] overflow-y-auto rounded-lg border border-line-strong bg-panel text-text shadow-[var(--elevation-2)] focus:outline-none',
              contentClassName,
            )}
          >
            <div data-slot="account-menu-header" className="flex items-center gap-2.5 px-3 py-3">
              <AvatarBadge initials={initials} size="md" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-sm font-semibold text-text">{user.name}</span>
                  {user.role && (
                    <span className="max-w-1/2 shrink-0 truncate rounded bg-panel2 px-1.5 py-0.5 text-[11px] font-medium leading-none text-muted">
                      {user.role}
                    </span>
                  )}
                </div>
                {user.email && (
                  <p className="mt-0.5 truncate text-xs text-muted">{user.email}</p>
                )}
              </div>
              {about && (
                <IconButton
                  compact
                  label={t('about')}
                  icon={<Info aria-hidden="true" className="size-4" />}
                  onClick={() => {
                    if (typeof about === 'function') {
                      runActionAfterClose(about)
                    } else {
                      pendingDialogRef.current = 'about'
                      setOpen(false)
                    }
                  }}
                />
              )}
            </div>

            {hasPreferences && (
              <div className="space-y-3 border-t border-line px-3 py-2.5">
                {controller && preferences && (
                  <div className="space-y-2.5">
                    <div className="space-y-1.5">
                      <span className="block text-xs font-medium text-muted">{t('accountTheme')}</span>
                      <InlineRadioGroup
                        label={t('themeMode')}
                        value={preferences.theme}
                        onValueChange={(theme) => {
                          runThemeTransition(() => {
                            controller.applyTheme(theme)
                            setPreferences((current) => (current ? { ...current, theme } : controller.readPreferences()))
                          }, document.activeElement instanceof HTMLElement ? document.activeElement : null)
                        }}
                        items={SCHEME_OPTIONS.map(({ value, labelKey, Icon }) => ({
                          value,
                          label: t(labelKey),
                          icon: <Icon aria-hidden="true" className="size-3.5 shrink-0" />,
                        }))}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-x-1 gap-y-1">
                      <span className="text-xs font-medium text-muted">{t('accountPalette')}</span>
                      <div
                        className="ml-auto flex flex-wrap items-center sm:gap-0.5"
                        role="group"
                        aria-label={t('palette')}
                      >
                        {palettes.map(({ id, label }) => {
                          const active = !customTheme && preferences.palette === id
                          const swatch = themeTokensByContrast[preferences.contrast][id][resolvedThemeMode]
                          return (
                            <Tooltip key={id} content={label} side="top" delay={200}>
                              <button
                                type="button"
                                aria-label={label}
                                aria-pressed={active}
                                onClick={(event) => choosePreset(id, event.detail ? event.nativeEvent : event.currentTarget)}
                                className="group ui-touch-target ui-control-feedback inline-flex size-6 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus"
                              >
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    'inline-flex size-4 items-center justify-center rounded-full outline-offset-2',
                                    active ? 'outline-2 outline-solid' : 'group-hover:outline group-hover:outline-1',
                                  )}
                                  style={{ backgroundColor: swatch.accent, outlineColor: swatch.accent }}
                                >
                                  {active && (
                                    <Check className="size-2.5" style={{ color: swatch['accent-ink'] }} />
                                  )}
                                </span>
                              </button>
                            </Tooltip>
                          )
                        })}
                        <button
                          type="button"
                          aria-pressed={customTheme !== null}
                          onClick={() => {
                            pendingDialogRef.current = 'custom-theme'
                            setOpen(false)
                          }}
                          className="ui-touch-target ui-control-feedback inline-flex h-7 items-center rounded-md px-1 text-xs font-medium text-muted hover:bg-hover hover:text-text focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus aria-pressed:bg-panel2 aria-pressed:text-text aria-pressed:underline"
                        >
                          <span>{t('accountCustomTheme')}</span>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="block text-xs font-medium text-muted">{t('themeContrast')}</span>
                      <InlineRadioGroup
                        label={t('themeContrast')}
                        value={preferences.contrast}
                        onValueChange={(contrast) => {
                          runThemeTransition(() => {
                            controller.applyContrast(contrast)
                            setPreferences((current) => (current ? { ...current, contrast } : controller.readPreferences()))
                          }, document.activeElement instanceof HTMLElement ? document.activeElement : null)
                        }}
                        items={CONTRAST_OPTIONS.map(({ value, labelKey }) => ({
                          value,
                          label: t(labelKey),
                        }))}
                      />
                    </div>
                  </div>
                )}

                {(hasLanguageControl || hasTimezoneControl) && (
                  <div className="space-y-2.5">
                    {hasLanguageControl && (
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs font-medium text-muted">{t('accountLanguage')}</span>
                        <div className={languageItems.length === 3 ? 'min-w-36' : 'min-w-28'}>
                          {languageItems.length <= 3 ? (
                            <InlineRadioGroup
                              label={t('language')}
                              value={activeLanguage}
                              onValueChange={changeLanguage}
                              items={languageItems}
                            />
                          ) : (
                            <Select
                              aria-label={t('language')}
                              value={activeLanguage}
                              onValueChange={(next) => changeLanguage(next as Language)}
                              options={languageItems}
                              className={preferenceSelectClassName}
                            />
                          )}
                        </div>
                      </div>
                    )}
                    {hasTimezoneControl && (
                      <TimezoneSelector
                        preference={activeTimezone}
                        onChange={changeTimezone}
                        popoverOpen={open}
                        listOpen={timezoneListOpen}
                        onListOpenChange={setTimezoneListOpen}
                      />
                    )}
                  </div>
                )}

                {preferencesSlot != null && (
                  <div className="border-t border-line pt-2.5">{preferencesSlot}</div>
                )}
              </div>
            )}

            {hasFooter && (
              <div data-slot="account-menu-footer" className="space-y-0.5 border-t border-line p-1.5">
                {actions?.map((action, index) => (
                  <button
                    key={action.id ?? index}
                    type="button"
                    disabled={action.disabled}
                    onClick={() => runActionAfterClose(action.onSelect)}
                    className={cn(
                      'ui-touch-target ui-control-feedback flex min-h-8 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus disabled:pointer-events-none disabled:opacity-50',
                      action.tone === 'danger'
                        ? 'text-danger hover:bg-danger-soft'
                        : 'text-text hover:bg-hover',
                    )}
                  >
                    {action.icon != null && (
                      <span aria-hidden="true" className="shrink-0 text-muted [&>svg]:size-4">
                        {action.icon}
                      </span>
                    )}
                    <span className="min-w-0 flex-1 truncate">{action.label}</span>
                  </button>
                ))}
                {onLogout && (
                  <div className="flex items-center gap-2 sm:gap-1.5 [@media(pointer:coarse)]:gap-2">
                    <button
                      type="button"
                      disabled={logoutPending}
                      data-slot="account-logout"
                      data-confirming={confirmingLogout || undefined}
                      onClick={handleLogoutClick}
                      className={cn(
                        'ui-touch-target ui-control-feedback flex min-h-8 min-w-0 flex-1 items-center gap-2 rounded-md border px-2 py-1.5 text-left text-sm font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus disabled:pointer-events-none disabled:opacity-50',
                        confirmingLogout
                          ? 'border-danger/60 bg-danger-soft text-danger'
                          : 'border-transparent text-muted hover:bg-hover hover:text-danger',
                      )}
                    >
                      <LogOut aria-hidden="true" className="size-4 shrink-0" />
                      <span className="truncate">
                        {confirmingLogout ? t('signOutConfirm') : t('signOut')}
                      </span>
                    </button>
                    {confirmingLogout && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={logoutPending}
                        onClick={() => setConfirmingLogout(false)}
                      >
                        {t('cancel')}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            )}
          </PopoverPrimitive.Content>
        </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>

      {controller && preferences && (
        <Dialog
          open={editor !== null}
          title={t('customTheme')}
          onClose={() => setEditor(null)}
        >
          {editor && (
            <Tabs
              label={t('palette')}
              defaultValue="custom"
              items={[
                {
                  value: 'presets',
                  label: t('themePresets'),
                  content: (
                    <div className="flex flex-wrap gap-2 pt-4">
                      {palettes.map(({ id, label }) => (
                        <Button
                          key={id}
                          variant="outline"
                          aria-pressed={!customTheme && preferences.palette === id}
                          onClick={(event) => {
                            choosePreset(id, event.detail ? event.nativeEvent : event.currentTarget)
                            setEditor(null)
                          }}
                        >
                          {label}
                        </Button>
                      ))}
                    </div>
                  ),
                },
                {
                  value: 'custom',
                  label: t('customTheme'),
                  content: (
                    <div className="pt-4">
                      <CustomThemeEditor
                        initialTheme={editor}
                        contrast={preferences.contrast}
                        onApply={(theme) => {
                          runThemeTransition(() => {
                            controller.applyCustomTheme(theme)
                            setCustomTheme(theme)
                            setEditor(null)
                          }, document.activeElement instanceof HTMLElement ? document.activeElement : null)
                        }}
                        onReset={() => {
                          choosePreset(preferences.palette)
                          setEditor(null)
                        }}
                      />
                    </div>
                  ),
                },
              ]}
            />
          )}
        </Dialog>
      )}

      {aboutObject && (
        <AboutDialog
          {...aboutObject}
          open={aboutOpen}
          onClose={() => setAboutOpen(false)}
        />
      )}
    </>
  )
}
