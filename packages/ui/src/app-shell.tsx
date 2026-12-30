import { useCallback, useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { cn } from './cn'
import { AppSwitcher, type AppSwitcherProps } from './app-switcher'
import { Drawer } from './drawer'
import { IconButton } from './icon-button'
import { Menu } from './icons'
import { MobileBottomNav, type SidebarNavItem } from './sidebar-nav'
import { useToastTopOffset } from './use-toast-top-offset'

export { SidebarNav, type SidebarNavGroup, type SidebarNavItem, type SidebarNavProps } from './sidebar-nav'

export interface SidebarBrandProps {
  title: ReactNode
  subtitle?: ReactNode
  icon?: ReactNode
  href?: string
  onClick?: (event: MouseEvent<HTMLElement>) => void
  action?: ReactNode
  wrapTitle?: boolean
  className?: string
}

export function SidebarBrand({
  title,
  subtitle,
  icon,
  href,
  onClick,
  action,
  wrapTitle = false,
  className,
}: SidebarBrandProps) {
  const content = (
    <>
      {icon != null && <span className="flex shrink-0 items-center justify-center">{icon}</span>}
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            'block text-sm font-semibold text-text',
            wrapTitle ? 'line-clamp-2 whitespace-normal leading-tight' : 'truncate leading-5',
          )}
        >
          {title}
        </span>
        {subtitle != null && (
          <span className="block truncate text-xs leading-4 text-muted">{subtitle}</span>
        )}
      </span>
    </>
  )

  const interactiveClassName =
    'ui-control-feedback flex min-w-0 flex-1 items-center gap-2.5 rounded-md py-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus'

  return (
    <div
      data-slot="sidebar-brand"
      className={cn(
        'flex min-w-0 items-center justify-between gap-2',
        wrapTitle ? 'min-h-14 py-1' : 'h-14',
        className,
      )}
    >
      {href != null ? (
        <a href={href} onClick={onClick} className={interactiveClassName}>
          {content}
        </a>
      ) : onClick != null ? (
        <button type="button" onClick={onClick} className={interactiveClassName}>
          {content}
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          {content}
        </div>
      )}
      {action != null && <div className="flex shrink-0 items-center gap-1">{action}</div>}
    </div>
  )
}

export interface AppShellSidebarContext {
  mobile: boolean
  closeNavigation: () => void
}

export type AppShellSidebarSlot = ReactNode | ((ctx: AppShellSidebarContext) => ReactNode)

function resolveSidebarSlot(
  slot: AppShellSidebarSlot | undefined,
  ctx: AppShellSidebarContext,
): ReactNode {
  if (slot == null) return null
  return typeof slot === 'function' ? slot(ctx) : slot
}

export interface AppShellProps {
  children: ReactNode
  sidebar?: AppShellSidebarSlot
  sidebarHeader?: AppShellSidebarSlot
  sidebarHeaderAction?: AppShellSidebarSlot
  sidebarSearch?: AppShellSidebarSlot
  appSwitcher?: AppSwitcherProps
  sidebarStatus?: ReactNode
  sidebarFooter?: AppShellSidebarSlot
  topbar?: ReactNode
  mobileBrand?: ReactNode
  mobileActions?: ReactNode
  mobileBottomNav?: readonly SidebarNavItem[]
  mobileBottomNavActiveId?: string
  navigationLabel?: string
  skipLabel?: string
  mainId?: string
  className?: string
  mainClassName?: string
}

export function AppShell({
  children,
  sidebar,
  sidebarHeader,
  sidebarHeaderAction,
  sidebarSearch,
  appSwitcher,
  sidebarStatus,
  sidebarFooter,
  topbar,
  mobileBrand,
  mobileActions,
  mobileBottomNav,
  mobileBottomNavActiveId,
  navigationLabel,
  skipLabel,
  mainId,
  className,
  mainClassName,
}: AppShellProps) {
  const { t } = useUIStrings()
  const generatedMainId = useId()
  const resolvedMainId = mainId ?? `app-shell-main-${generatedMainId}`
  const mainRef = useRef<HTMLElement | null>(null)
  const headerRef = useRef<HTMLElement | null>(null)
  const [navigationOpen, setNavigationOpen] = useState(false)

  const closeNavigation = useCallback(() => setNavigationOpen(false), [])
  const hasSidebar = sidebar != null
  const showMobileDrawer = hasSidebar && !mobileBottomNav?.length
  const hasTopbar = topbar != null
  const sidebarOnly = hasSidebar && !hasTopbar
  const hasAppSwitcher = Boolean(appSwitcher?.apps.length)
  const showHeader = hasSidebar || hasTopbar || hasAppSwitcher

  useToastTopOffset(headerRef, showHeader)

  useEffect(() => {
    if (!showMobileDrawer) {
      setNavigationOpen(false)
      return
    }
    if (typeof window.matchMedia !== 'function') {
      return
    }
    const media = window.matchMedia('(min-width: 1024px)')
    const handleChange = (event: { matches: boolean }) => {
      if (event.matches) setNavigationOpen(false)
    }
    if (media.matches) setNavigationOpen(false)
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', handleChange)
      return () => media.removeEventListener('change', handleChange)
    }
    media.addListener(handleChange)
    return () => media.removeListener(handleChange)
  }, [showMobileDrawer])

  const desktopCtx: AppShellSidebarContext = { mobile: false, closeNavigation }
  const mobileCtx: AppShellSidebarContext = { mobile: true, closeNavigation }
  const sidebarHeaderContent = resolveSidebarSlot(sidebarHeader, desktopCtx)
  const sidebarHeaderActionContent = hasSidebar ? resolveSidebarSlot(sidebarHeaderAction, desktopCtx) : null
  const combineSidebarHeader = sidebarHeader == null && hasAppSwitcher
  const sidebarSwitcher = appSwitcher?.apps.length ? (
    <AppSwitcher
      {...appSwitcher}
      variant={appSwitcher.variant ?? (combineSidebarHeader ? 'brand' : 'outline')}
      className={cn(
        'data-[variant=brand]:min-h-11',
        combineSidebarHeader ? 'min-w-0 flex-1' : 'w-full',
        appSwitcher.className,
      )}
    />
  ) : null
  const sidebarSearchContent = (ctx: AppShellSidebarContext) => {
    const content = resolveSidebarSlot(sidebarSearch, ctx)
    return content == null ? null : (
      <div
        data-slot="app-shell-sidebar-search"
        className={cn('shrink-0 overflow-hidden scrollbar-gutter-stable pt-3 pb-1', ctx.mobile ? 'px-4' : 'px-3')}
      >
        {content}
      </div>
    )
  }
  const mobileSearch = showMobileDrawer ? sidebarSearchContent(mobileCtx) : null
  const desktopFooter = resolveSidebarSlot(sidebarFooter, desktopCtx)
  const mobileFooter = showMobileDrawer ? resolveSidebarSlot(sidebarFooter, mobileCtx) : null

  return (
    <div
      data-slot="app-shell"
      data-has-sidebar={hasSidebar ? 'true' : undefined}
      className={cn('flex min-h-dvh min-w-0 bg-bg text-text', className)}
    >
      <a
        href={`#${resolvedMainId}`}
        data-slot="skip-link"
        onClick={() => {
          mainRef.current?.focus({ preventScroll: false })
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:inline-flex focus:min-h-9 focus:items-center focus:rounded-md focus:border focus:border-line-strong focus:bg-panel focus:px-3 focus:py-1.5 focus:text-sm focus:font-medium focus:text-text focus:shadow-[var(--elevation-2)] focus:outline-2 focus:outline-offset-2 focus:outline-focus"
      >
        {skipLabel ?? t('skipToContent')}
      </a>
      {hasSidebar && (
        <aside
          data-slot="app-shell-sidebar"
          className="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-(--ui-sidebar-width) lg:shrink-0 lg:flex-col lg:border-r lg:border-line lg:bg-panel"
        >
          {(sidebarHeaderContent != null || combineSidebarHeader || sidebarHeaderActionContent != null) && (
            <div
              data-slot="app-shell-sidebar-header"
              className="flex h-14 shrink-0 items-center gap-1.5 border-b border-line px-2.5"
            >
              <div className="flex min-w-0 flex-1 items-center [&>[data-slot=sidebar-brand]]:w-full">
                {combineSidebarHeader ? sidebarSwitcher : sidebarHeaderContent}
              </div>
              {sidebarHeaderActionContent != null && (
                <div className="flex shrink-0 items-center gap-1">{sidebarHeaderActionContent}</div>
              )}
            </div>
          )}
          {sidebarSearchContent(desktopCtx)}
          {!combineSidebarHeader && sidebarSwitcher != null && (
            <div className="shrink-0 px-3 py-2">{sidebarSwitcher}</div>
          )}
          <div className="min-h-0 flex-1 overflow-y-auto scrollbar-gutter-stable px-3 py-2">
            {resolveSidebarSlot(sidebar, desktopCtx)}
          </div>
          {sidebarStatus != null && (
            <div data-slot="app-shell-sidebar-status" className="shrink-0 px-3 py-2">{sidebarStatus}</div>
          )}
          {desktopFooter != null && (
            <div data-slot="app-shell-sidebar-footer" className="shrink-0 border-t border-line p-2">
              {desktopFooter}
            </div>
          )}
        </aside>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        {showHeader && (
          <header
            ref={headerRef}
            data-slot="app-shell-header"
            className={cn(
              'sticky top-0 z-30 flex items-center gap-2 border-b border-line bg-panel',
              sidebarOnly
                ? 'h-12 px-3 lg:hidden'
                : 'min-h-14 flex-wrap px-3 py-2 sm:px-4',
            )}
          >
            {showMobileDrawer && (
              <IconButton
                className="lg:hidden"
                label={t('openNavigation')}
                aria-expanded={navigationOpen}
                aria-haspopup="dialog"
                icon={<Menu aria-hidden="true" className="size-4" />}
                onClick={() => setNavigationOpen(true)}
              />
            )}
            {!hasSidebar && appSwitcher?.apps.length ? <AppSwitcher {...appSwitcher} /> : null}
            {sidebarOnly ? (
              <>
                {mobileBrand != null && <div className="min-w-0 flex-1">{mobileBrand}</div>}
                {mobileActions != null && (
                  <div className="ml-auto flex shrink-0 items-center gap-1.5">{mobileActions}</div>
                )}
              </>
            ) : (
              topbar
            )}
          </header>
        )}
        <main
          data-slot="app-shell-main"
          ref={mainRef}
          id={resolvedMainId}
          tabIndex={-1}
          className={cn('mx-auto w-full min-w-0 flex-1 px-3 pt-3 focus:outline-none sm:px-5 sm:pt-5', mainClassName)}
        >
          {children}
        </main>
      </div>
      {mobileBottomNav && mobileBottomNav.length > 0 && (
        <MobileBottomNav items={mobileBottomNav} activeId={mobileBottomNavActiveId} label={navigationLabel} />
      )}
      {showMobileDrawer && (
        <Drawer
          open={navigationOpen}
          onClose={closeNavigation}
          side="left"
          title={navigationLabel ?? t('navigation')}
          headerClassName={mobileSearch ? 'h-14 px-2.5' : undefined}
          beforeBody={mobileSearch}
          footer={mobileFooter}
        >
          <div onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !(event.target instanceof Element)) return
            const link = event.target.closest('a[href]')
            if (link && !link.hasAttribute('target')) closeNavigation()
          }}>
            {appSwitcher?.apps.length ? (
              <div className="mb-3">
                <AppSwitcher
                  {...appSwitcher}
                  variant={appSwitcher.variant ?? (sidebarHeader == null ? 'brand' : 'outline')}
                  className={cn('w-full data-[variant=brand]:min-h-11', appSwitcher.className)}
                  onSelect={(app) => {
                    closeNavigation()
                    appSwitcher.onSelect?.(app)
                  }}
                />
              </div>
            ) : null}
            {resolveSidebarSlot(sidebar, mobileCtx)}
            {sidebarStatus != null && <div data-slot="app-shell-sidebar-status" className="mt-2 px-2 py-2">{sidebarStatus}</div>}
          </div>
        </Drawer>
      )}
    </div>
  )
}
