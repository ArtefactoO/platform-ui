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
  getTimeZoneBadgeLabel,
  useOptionalTimezone,
  type CustomPalette,
  type CustomTheme,
  type Language,
  type LanguageCode,
  type TimezonePreference,
} from '@sintezza/platform-ui-core'
import { languageNames as defaultLanguageNames, languages as defaultLanguages, useUILanguage, useUILanguageControl, useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { AboutDialog, type AboutDialogProps } from './about-dialog'
import { TimezonePicker } from './account-timezone-selector'
import { Button } from './button'
import { cn } from './cn'
import { CustomThemeEditor } from './custom-theme-editor'
import { Dialog } from './dialog'
import { IconButton } from './icon-button'
import {
  ChevronDown,
  ChevronsUpDown,
  Compass,
  Info,
  LogOut,
} from './icons'
import { useModalPopoverPortal } from './modal-popover-portal'
import { BEFORE_REPLAYED_SELECT_PRESS, usePopoverSurfaceExit } from './popover-motion'
import { useRestartWelcomeTour } from './onboarding-provider'
import { PreferencesControls, useAppearancePreferences } from './preferences-controls'
import { Tabs } from './tabs'
import { createThemeController, initTheme, type ThemeControllerOptions } from './theme'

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
  themeOptions?: ThemeControllerOptions<readonly CustomPalette[] | undefined>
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
  confirmLogout?: boolean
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
          'ui-touch-target ui-control-feedback inline-flex min-w-0 items-center gap-2 rounded-md border border-transparent bg-transparent px-2 text-left hover:border-line hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:pointer-events-none disabled:opacity-50 data-[state=open]:border-line data-[state=open]:bg-selected',
          isSidebar ? 'w-full py-1.5' : 'h-9 max-w-[16rem] py-1',
          timezoneBadge && 'max-sm:gap-1 max-sm:px-1 max-[360px]:h-auto max-[360px]:shrink-0 max-[360px]:flex-col max-[360px]:gap-0.5',
          className,
        )}
        aria-label={timezoneBadge ? `${user.name}, ${timezoneBadge}` : user.name}
        {...rest}
      >
        <AvatarBadge initials={initials} size="sm" />
        <span className="hidden min-w-0 flex-1 truncate text-sm font-medium leading-4 text-text sm:inline">{user.name}{timezoneBadge ? ' ' : null}</span>
        {timezoneBadge && (
          <span
            data-slot="account-timezone-badge"
            className="shrink-0 rounded border border-line-strong bg-panel2 px-1.5 py-0.5 font-mono text-[11px] leading-none tabular-nums text-muted"
          >
            {timezoneBadge}
          </span>
        )}
        {isSidebar ? (
          <ChevronsUpDown aria-hidden="true" className={cn('size-4 shrink-0 text-muted', timezoneBadge && 'max-[360px]:hidden')} />
        ) : (
          <ChevronDown aria-hidden="true" className={cn('size-3.5 shrink-0 text-muted', timezoneBadge && 'max-[360px]:hidden')} />
        )}
      </button>
    )
  },
)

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
  confirmLogout = true,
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

  const { paletteStorageKey, themeStorageKey, contrastStorageKey, motionStorageKey, defaultPalette, customPalettes, customThemeStorageKey, recentCustomThemesStorageKey, cookieDomain } = themeOptions ?? {}
  const normalizedThemeOptions = useMemo<AccountMenuProps['themeOptions'] | null>(
    () => paletteStorageKey !== undefined && themeStorageKey !== undefined
      ? { paletteStorageKey, themeStorageKey, contrastStorageKey, motionStorageKey, defaultPalette, customPalettes, customThemeStorageKey, recentCustomThemesStorageKey, cookieDomain }
      : null,
    [paletteStorageKey, themeStorageKey, contrastStorageKey, motionStorageKey, defaultPalette, customPalettes, customThemeStorageKey, recentCustomThemesStorageKey, cookieDomain],
  )
  const controller = useMemo(
    () => normalizedThemeOptions ? createThemeController(normalizedThemeOptions) : null,
    [normalizedThemeOptions],
  )
  useEffect(() => {
    if (normalizedThemeOptions) return initTheme(normalizedThemeOptions)
  }, [normalizedThemeOptions])

  const appearance = useAppearancePreferences(controller, open)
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
    if (!open) {
      setConfirmingLogout(false)
      setTimezoneListOpen(false)
    }
  }, [open])

  const activeLanguage = explicitLanguage ?? languageControl?.language ?? uiLanguage
  const changeLanguage = onLanguageChange ? (next: string) => onLanguageChange(next as L) : languageControl?.setLanguage ?? null
  const languages = explicitLanguages ?? languageControl?.languages ?? defaultLanguages
  const languageNames: Readonly<Record<string, string>> = languageControl?.languageNames ?? defaultLanguageNames
  const hasLanguageControl = changeLanguage !== null && languages.length > 1

  const activeTimezone = explicitTimezone ?? timezoneContext?.preference ?? null
  const changeTimezone = onTimezoneChange ?? timezoneContext?.setPreference ?? null
  const hasTimezoneControl = showTimezone && activeTimezone !== null && changeTimezone !== null

  const closeTimezonePicker = () => {
    setTimezoneListOpen(false)
    window.requestAnimationFrame(() => timezoneTriggerRef.current?.focus({ preventScroll: true }))
  }

  const timezoneBadge = hasTimezoneControl ? getTimeZoneBadgeLabel(activeTimezone) : null

  const isSidebar = placement === 'sidebar'
  const initials = getUserInitials(user.name, user.initials)
  const triggerAriaLabel = [user.name, timezoneBadge, t('accountMenu')]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(', ')
  const hasPreferences = Boolean(controller || hasLanguageControl || hasTimezoneControl)
  const restartWelcomeTour = useRestartWelcomeTour()
  const restartTour = onRestartTour ?? restartWelcomeTour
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
    if (!confirmLogout || !confirmingLogout) {
      if (onBeforeLogout && onBeforeLogout() === false) return
      if (confirmLogout) {
        setConfirmingLogout(true)
        return
      }
      setOpen(false)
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
              if (target === 'custom-theme' && appearance) {
                queueMicrotask(() => setEditor(appearance.readEditorTheme()))
              } else if (target === 'about') {
                queueMicrotask(() => setAboutOpen(true))
              } else if (pendingAction) {
                queueMicrotask(pendingAction)
              }
            }}
            className={cn(
              'ui-popover-surface z-(--ui-z-popover) max-h-[var(--radix-popover-content-available-height)] w-[312px] max-w-[min(312px,calc(100vw-16px))] overflow-y-auto rounded-lg border border-line bg-panel text-text shadow-[var(--elevation-2)] focus:outline-none',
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
                      <span className="min-w-0 whitespace-normal text-sm font-semibold text-text [overflow-wrap:anywhere]">{user.name}</span>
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
                    <PreferencesControls
                      appearance={appearance}
                      language={hasLanguageControl ? { value: activeLanguage, values: languages, names: languageNames, onChange: changeLanguage } : undefined}
                      timezone={hasTimezoneControl ? { preference: activeTimezone, triggerRef: timezoneTriggerRef, onOpen: () => setTimezoneListOpen(true) } : undefined}
                      onOpenCustomTheme={() => {
                        pendingDialogRef.current = 'custom-theme'
                        setOpen(false)
                      }}
                    />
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
                          data-confirming={(confirmLogout && confirmingLogout) || undefined}
                          onClick={handleLogoutClick}
                          className={cn(
                            'ui-touch-target ui-control-feedback flex min-h-8 min-w-0 flex-1 items-center gap-2 rounded-md border px-2 py-1.5 text-left text-sm font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus disabled:pointer-events-none disabled:opacity-50',
                            confirmLogout && confirmingLogout
                              ? 'border-danger/60 bg-danger-soft text-danger'
                              : 'border-transparent text-muted hover:bg-hover hover:text-danger',
                          )}
                        >
                          <LogOut aria-hidden="true" className="size-4 shrink-0" />
                          <span className="truncate">
                            {confirmLogout && confirmingLogout ? t('signOutConfirm') : t('signOut')}
                          </span>
                        </button>
                        {confirmLogout && confirmingLogout && (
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

      {appearance && (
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
                      {appearance.palettePresets.map(({ id, label }) => (
                        <Button
                          key={id}
                          variant="outline"
                          aria-pressed={!appearance.customTheme && appearance.preferences.palette === id}
                          onClick={(event) => {
                            appearance.choosePreset(id, event.detail ? event.nativeEvent : event.currentTarget)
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
                        contrast={appearance.preferences.contrast}
                        recentThemes={appearance.recentCustomThemes}
                        activeTheme={appearance.customTheme}
                        onApply={theme => appearance.applyCustom(theme, () => setEditor(null))}
                        onSelectRecent={theme => appearance.applyCustom(theme, () => setEditor(null))}
                        onRemoveRecent={appearance.removeRecent}
                        onReset={() => {
                          appearance.choosePreset(appearance.preferences.palette)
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
