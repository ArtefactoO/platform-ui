import {
  forwardRef,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react'
import { Popover as PopoverPrimitive } from 'radix-ui'
import {
  generateTheme,
  getTimeZoneBadgeLabel,
  palettes,
  serializeTheme,
  themeTokensByContrast,
  useOptionalTimezone,
  type CustomTheme,
  type Language,
  type LanguageCode,
  type PaletteId,
  type ThemeContrast,
  type ThemePreference,
  type TimezonePreference,
} from '@sintezza/platform-ui-core'
import { languageNames as defaultLanguageNames, languages as defaultLanguages, useUILanguage, useUILanguageControl, useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { AboutDialog, type AboutDialogProps } from './about-dialog'
import { AccountMotionSwitch } from './account-motion-switch'
import { TimezonePicker, TimezoneTrigger } from './account-timezone-selector'
import { Button } from './button'
import { cn } from './cn'
import { InlineRadioGroup } from './inline-radio-group'
import { CustomThemeEditor } from './custom-theme-editor'
import { Dialog } from './dialog'
import { IconButton } from './icon-button'
import {
  Check,
  ChevronDown,
  ChevronsUpDown,
  Compass,
  Info,
  LogOut,
  Monitor,
  Moon,
  SlidersHorizontal,
  Sun,
} from './icons'
import { useModalPopoverPortal } from './modal-popover-portal'
import { BEFORE_REPLAYED_SELECT_PRESS, usePopoverSurfaceExit } from './popover-motion'
import { useOnboarding } from './onboarding-provider'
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

export interface AccountMenuProps<L extends string = Language> {
  user: AccountMenuUser
  placement?: AccountMenuPlacement
  themeOptions?: ThemeControllerOptions
  language?: NoInfer<L>
  languages?: readonly L[]
  onLanguageChange?: (language: NoInfer<L>) => void
  timezone?: TimezonePreference
  onTimezoneChange?: (preference: TimezonePreference) => void
  showTimezone?: boolean
  preferencesSlot?: ReactNode
  actions?: readonly AccountMenuAction[]
  onRestartTour?: () => void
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
      data-initials={initials}
      className={cn(
        'inline-flex shrink-0 select-none items-center justify-center rounded-md bg-panel2 font-semibold text-text before:content-[attr(data-initials)]',
        size === 'md' ? 'size-9 text-xs' : 'size-7 text-[11px]',
      )}
    />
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
          'ui-touch-target ui-control-feedback inline-flex min-w-0 items-center gap-2 rounded-md border border-transparent bg-transparent px-2 text-left hover:border-line hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:pointer-events-none disabled:opacity-50 data-[state=open]:border-line-strong data-[state=open]:bg-selected',
          isSidebar ? 'w-full py-1.5' : 'h-9 max-w-[16rem] py-1',
          className,
        )}
        {...rest}
      >
        <AvatarBadge initials={initials} size="sm" />
        <span className="min-w-0 flex-1 truncate text-sm font-medium leading-4 text-text">{user.name}{timezoneBadge ? ' ' : null}</span>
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

const preferenceRowClassName = 'flex min-h-7 items-center justify-between gap-2'
const preferenceLabelClassName = 'shrink-0 text-xs font-medium text-muted'
const swatchButtonClassName = 'ui-touch-target ui-control-feedback inline-flex size-[24px] items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus'

const preferenceSelectClassName = 'ui-touch-target ui-control-feedback h-8 gap-2 border-line bg-bg px-2.5 text-xs text-text hover:bg-hover'
export function AccountMenu<L extends string = Language>({
  user,
  placement = 'topbar',
  themeOptions,
  language: explicitLanguage,
  languages: explicitLanguages,
  onLanguageChange,
  timezone: explicitTimezone,
  onTimezoneChange,
  showTimezone = true,
  preferencesSlot,
  actions,
  onRestartTour,
  about,
  onLogout,
  onBeforeLogout,
  open: controlledOpen,
  defaultOpen,
  onOpenChange,
  triggerClassName,
  contentClassName,
}: AccountMenuProps<L>) {
  const { t } = useUIStrings()
  const uiLanguage = useUILanguage<LanguageCode>()
  const languageControl = useUILanguageControl<LanguageCode>()
  const timezoneContext = useOptionalTimezone()
  const { trigger, triggerRef, container } = useModalPopoverPortal()
  const { ref: exitRef, onCloseAutoFocus } = usePopoverSurfaceExit(trigger)
  const contentRef = useRef<HTMLDivElement | null>(null)
  const setContent = useCallback((element: HTMLDivElement | null) => {
    contentRef.current = element
    exitRef(element)
  }, [exitRef])
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen ?? false)
  const open = controlledOpen ?? uncontrolledOpen
  const setOpen = useCallback((next: boolean) => {
    if (controlledOpen === undefined) setUncontrolledOpen(next)
    onOpenChange?.(next)
  }, [controlledOpen, onOpenChange])

  useEffect(() => {
    if (!open || !trigger) return
    const doc = trigger.ownerDocument
    const dismissFromOutside = (event: Event) => {
      const content = contentRef.current
      if (content && !event.composedPath().includes(content)) setOpen(false)
    }
    doc.addEventListener(BEFORE_REPLAYED_SELECT_PRESS, dismissFromOutside)
    return () => doc.removeEventListener(BEFORE_REPLAYED_SELECT_PRESS, dismissFromOutside)
  }, [open, setOpen, trigger])

  const { paletteStorageKey, themeStorageKey, contrastStorageKey, motionStorageKey, defaultPalette, customThemeStorageKey, recentCustomThemesStorageKey, cookieDomain } = themeOptions ?? {}
  const normalizedThemeOptions = useMemo<ThemeControllerOptions | null>(
    () => paletteStorageKey !== undefined && themeStorageKey !== undefined
      ? { paletteStorageKey, themeStorageKey, contrastStorageKey, motionStorageKey, defaultPalette, customThemeStorageKey, recentCustomThemesStorageKey, cookieDomain }
      : null,
    [paletteStorageKey, themeStorageKey, contrastStorageKey, motionStorageKey, defaultPalette, customThemeStorageKey, recentCustomThemesStorageKey, cookieDomain],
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
  const [recentCustomThemes, setRecentCustomThemes] = useState(() => controller?.readRecentCustomThemes() ?? [])
  const [editor, setEditor] = useState<CustomTheme | null>(null)
  const [aboutOpen, setAboutOpen] = useState(false)
  const [timezoneListOpen, setTimezoneListOpen] = useState(false)
  const timezoneTriggerRef = useRef<HTMLButtonElement>(null)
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
    setRecentCustomThemes(controller.readRecentCustomThemes())
    return dispose
  }, [controller, normalizedThemeOptions])

  useEffect(() => {
    if (!open) {
      setConfirmingLogout(false)
      setTimezoneListOpen(false)
      return
    }
    if (controller) {
      setPreferences(controller.readPreferences())
      setCustomTheme(controller.readCustomTheme())
      setRecentCustomThemes(controller.readRecentCustomThemes())
    }
  }, [open, controller])

  const activeLanguage = explicitLanguage ?? languageControl?.language ?? uiLanguage
  const changeLanguage = onLanguageChange ? (next: string) => onLanguageChange(next as L) : languageControl?.setLanguage ?? null
  const languages = explicitLanguages ?? languageControl?.languages ?? defaultLanguages
  const languageNames: Readonly<Record<string, string>> = languageControl?.languageNames ?? defaultLanguageNames
  const languageItems = languages.map(value => {
    const code = value.toUpperCase()
    const name = Object.hasOwn(languageNames, value) ? languageNames[value] : undefined
    return { value, label: code, name: name ?? code, ariaLabel: name && name !== code ? `${code}, ${name}` : code }
  })
  const hasLanguageControl = changeLanguage !== null && languageItems.length > 1

  const activeTimezone = explicitTimezone ?? timezoneContext?.preference ?? null
  const changeTimezone = onTimezoneChange ?? timezoneContext?.setPreference ?? null
  const hasTimezoneControl = showTimezone && activeTimezone !== null && changeTimezone !== null

  const closeTimezonePicker = () => {
    setTimezoneListOpen(false)
    window.requestAnimationFrame(() => timezoneTriggerRef.current?.focus({ preventScroll: true }))
  }

  const timezoneBadge = hasTimezoneControl ? getTimeZoneBadgeLabel(activeTimezone) : null

  const resolvedThemeMode = currentTheme()
  const choosePreset = (palette: PaletteId, origin: HTMLElement | MouseEvent | null = document.activeElement instanceof HTMLElement ? document.activeElement : null) => {
    if (!controller) return
    runThemeTransition(() => {
      controller.applyPalette(palette)
      setCustomTheme(null)
      setPreferences((current) => (current ? { ...current, palette } : controller.readPreferences()))
    }, origin)
  }

  const applyCustom = (theme: CustomTheme) => {
    if (!controller) return
    runThemeTransition(() => {
      controller.applyCustomTheme(theme)
      setCustomTheme(theme)
      setRecentCustomThemes(controller.readRecentCustomThemes())
      setEditor(null)
    }, document.activeElement instanceof HTMLElement ? document.activeElement : null)
  }

  const isSidebar = placement === 'sidebar'
  const initials = getUserInitials(user.name, user.initials)
  const triggerAriaLabel = [user.name, timezoneBadge, t('accountMenu')]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(', ')
  const hasPreferences = Boolean(controller || hasLanguageControl || hasTimezoneControl)
  const onboarding = useOnboarding()
  const restartTour = onRestartTour ?? onboarding?.restartTour
  const footerActions: readonly AccountMenuAction[] | undefined = restartTour
    ? [...actions ?? [], { id: 'onboarding-tour', label: t('tourRestart'), icon: <Compass />, onSelect: () => {
      trigger?.focus({ preventScroll: true })
      restartTour()
    } }]
    : actions
  const hasFooter = Boolean(footerActions?.length || onLogout)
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
            ref={setContent}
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
              if (!timezoneListOpen || !hasTimezoneControl) return
              event.preventDefault()
              closeTimezonePicker()
            }}
            onCloseAutoFocus={(event) => {
              const target = pendingDialogRef.current
              const pendingAction = pendingActionRef.current
              if (!target && !pendingAction) {
                onCloseAutoFocus(event)
                return
              }
              pendingDialogRef.current = null
              pendingActionRef.current = null
              event.preventDefault()
              trigger?.focus({ preventScroll: true })
              if (target === 'custom-theme' && controller) {
                queueMicrotask(() => {
                  const active = controller.readCustomTheme()
                  const stored = controller.readPreferences()
                  setCustomTheme(active)
                  setPreferences(stored)
                  setRecentCustomThemes(controller.readRecentCustomThemes())
                  setEditor(active ?? { accent: themeTokensByContrast[stored.contrast][stored.palette].dark.accent })
                })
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
            {timezoneListOpen && hasTimezoneControl ? (
              <TimezonePicker preference={activeTimezone} onChange={changeTimezone} onBack={closeTimezonePicker} />
            ) : (
              <>
                <div data-slot="account-menu-header" className="flex items-center gap-2.5 px-3 py-2.5">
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
                  <div className="space-y-2 border-t border-line px-3 py-2.5">
                    {controller && preferences && (
                      <>
                        <InlineRadioGroup
                          label={t('themeMode')}
                          value={preferences.theme}
                          onValueChange={(theme, origin) => {
                            runThemeTransition(() => {
                              controller.applyTheme(theme)
                              setPreferences((current) => (current ? { ...current, theme } : controller.readPreferences()))
                            }, origin)
                          }}
                          items={SCHEME_OPTIONS.map(({ value, labelKey, Icon }) => ({
                            value,
                            label: t(labelKey),
                            icon: <Icon aria-hidden="true" className="size-3.5 shrink-0" />,
                          }))}
                        />

                        <div className={cn(preferenceRowClassName, 'max-sm:flex-wrap [@media(pointer:coarse)]:flex-wrap')}>
                          <span className={preferenceLabelClassName}>{t('accountPalette')}</span>
                          <div className="flex min-w-0 flex-wrap items-center justify-end" role="group" aria-label={t('palette')}>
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
                                    className={cn(swatchButtonClassName, 'group rounded-full')}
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
                            {recentCustomThemes.length > 0 && (
                              <span aria-hidden="true" className="mx-0.5 hidden h-4 w-px shrink-0 bg-line-strong sm:inline-block [@media(pointer:coarse)]:hidden" />
                            )}
                            {recentCustomThemes.map((item) => {
                              const key = serializeTheme(item)
                              const active = customTheme !== null && serializeTheme(customTheme) === key
                              const swatch = generateTheme({ ...item, mode: resolvedThemeMode, contrast: preferences.contrast })
                              const hex = (typeof item.accent === 'number' ? swatch.accent : item.accent).toUpperCase()
                              const label = item.tintSurfaces ? t('themeRecentTinted', { hex }) : hex
                              return (
                                <Tooltip key={key} content={label} delay={200}>
                                  <button
                                    type="button"
                                    aria-label={label}
                                    aria-pressed={active}
                                    onClick={() => applyCustom(item)}
                                    className={cn(swatchButtonClassName, 'group rounded-md')}
                                  >
                                    <span
                                      aria-hidden="true"
                                      className={cn(
                                        'inline-flex size-4 items-center justify-center rounded-[5px] border border-line-strong outline-offset-1',
                                        active ? 'outline-2 outline-solid outline-focus' : 'group-hover:outline group-hover:outline-line-strong',
                                      )}
                                      style={{ backgroundColor: swatch.accent }}
                                    >
                                      {active && <Check className="size-2.5" style={{ color: swatch['accent-ink'] }} />}
                                    </span>
                                  </button>
                                </Tooltip>
                              )
                            })}
                            <Tooltip content={t('customTheme')}>
                              <button
                                type="button"
                                aria-label={t('customTheme')}
                                aria-pressed={customTheme !== null}
                                onClick={() => {
                                  pendingDialogRef.current = 'custom-theme'
                                  setOpen(false)
                                }}
                                className={cn(
                                  swatchButtonClassName,
                                  'ml-0.5 rounded-md border border-line bg-panel2 text-muted hover:border-line-strong hover:bg-hover hover:text-text aria-pressed:border-line-strong aria-pressed:text-text',
                                )}
                              >
                                <SlidersHorizontal aria-hidden="true" className="size-3.5" />
                              </button>
                            </Tooltip>
                          </div>
                        </div>

                        <div className={preferenceRowClassName}>
                          <span className={preferenceLabelClassName}>{t('themeContrast')}</span>
                          <InlineRadioGroup
                            compact
                            className="min-w-0 w-[196px]"
                            label={t('themeContrast')}
                            value={preferences.contrast}
                            onValueChange={(contrast, origin) => {
                              runThemeTransition(() => {
                                controller.applyContrast(contrast)
                                setPreferences((current) => (current ? { ...current, contrast } : controller.readPreferences()))
                              }, origin)
                            }}
                            items={CONTRAST_OPTIONS.map(({ value, labelKey }) => ({
                              value,
                              label: t(labelKey),
                            }))}
                          />
                        </div>
                        <AccountMotionSwitch applyMotion={controller.applyMotion} />
                      </>
                    )}

                    {hasLanguageControl && (
                      <div className={preferenceRowClassName}>
                        <span className={preferenceLabelClassName}>{t('accountLanguage')}</span>
                        <div className={languageItems.length === 2 ? 'w-24' : 'min-w-0 w-36'}>
                          {languageItems.length <= 3 ? (
                            <InlineRadioGroup
                              compact
                              label={t('language')}
                              value={activeLanguage}
                              onValueChange={changeLanguage}
                              items={languageItems}
                            />
                          ) : (
                            <Select
                              aria-label={t('language')}
                              portalLabel={t('language')}
                              value={activeLanguage}
                              onValueChange={changeLanguage}
                              options={languageItems.map(({ value, name }) => ({ value, label: name }))}
                              className={preferenceSelectClassName}
                            />
                          )}
                        </div>
                      </div>
                    )}
                    {hasTimezoneControl && (
                      <TimezoneTrigger
                        preference={activeTimezone}
                        triggerRef={timezoneTriggerRef}
                        onOpen={() => setTimezoneListOpen(true)}
                      />
                    )}
                  </div>
                )}

                {preferencesSlot != null && (
                  <div className="border-t border-line px-3 py-2.5">{preferencesSlot}</div>
                )}

                {hasFooter && (
                  <div data-slot="account-menu-footer" className="space-y-0.5 border-t border-line p-1.5">
                    {footerActions?.map((action, index) => (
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
              </>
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
                        recentThemes={recentCustomThemes}
                        activeTheme={customTheme}
                        onApply={applyCustom}
                        onSelectRecent={applyCustom}
                        onRemoveRecent={theme => setRecentCustomThemes(controller.removeRecentCustomTheme(theme))}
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
