import type { Meta, StoryObj } from '@storybook/react-vite'
import { useEffect, useState } from 'react'
import { serializeTheme } from '@sintezza/platform-ui-core'
import {
  AccountMenu,
  AppShell,
  Button,
  Card,
  CommandPalette,
  DataTable,
  IconButton,
  SidebarBrand,
  SidebarNav,
  SidebarSearchTrigger,
  StatusBadge,
  Switch,
  TimezoneProvider,
  ToastProvider,
  useTimezone,
  useToast,
} from '@sintezza/platform-ui-react'
import {
  Activity,
  Boxes,
  KeyRound,
  LayoutDashboard,
  RefreshCw,
  Server,
  ShieldCheck,
} from '@sintezza/platform-ui-react/icons'
import { createI18n } from '@sintezza/platform-ui-react/i18n'
import './showcase.css'

const { Provider: I18nProvider, useI18n } = createI18n(
  {
    consoleName: { ru: 'Панель операций', en: 'Operations Console' },
    consoleSub: { ru: 'Кластеры и сервисы', en: 'Cluster operations' },
    overview: { ru: 'Обзор', en: 'Overview' },
    services: { ru: 'Сервисы', en: 'Services' },
    activity: { ru: 'Журнал событий', en: 'Activity log' },
    access: { ru: 'Доступ и ключи', en: 'Access and keys' },
    environment: { ru: 'Окружение', en: 'Environment' },
    refresh: { ru: 'Обновить данные', en: 'Refresh data' },
    showToast: { ru: 'Показать уведомление', en: 'Show notification' },
    toastTitle: { ru: 'Синхронизация завершена', en: 'Sync completed' },
    toastBody: { ru: 'Уведомление располагается ниже шапки.', en: 'Notifications stay below the topbar.' },
    desktopNotifications: { ru: 'Звук уведомлений', en: 'Notification sound' },
    sessionEnded: { ru: 'Сессия завершена', en: 'Session ended' },
    apiTokens: { ru: 'API-токены', en: 'API tokens' },
    serviceCol: { ru: 'Сервис', en: 'Service' },
    statusCol: { ru: 'Статус', en: 'Status' },
    updatedCol: { ru: 'Обновлено', en: 'Updated' },
  },
  { storageKey: 'chrome-story-lang', defaultLanguage: 'ru' },
)

const SAMPLE_USER = {
  name: 'Алексей Иванов',
  email: 'ops.admin@example.org',
  role: 'Admin',
}

const SAMPLE_ABOUT = {
  appName: 'Operations Console',
  version: '0.10.0',
  buildSha: 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678',
  commitUrlPrefix: 'https://example.org/commits/',
  entries: [
    { id: 'r1', date: '2026-04-10', text: 'Единый каркас консоли с боковой навигацией и профилем.' },
    { id: 'r2', date: '2026-04-02', text: 'Добавлен выбор часового пояса с живыми часами.' },
  ],
}

const SAMPLE_SERVICES = [
  { id: 'svc-api', name: 'Public API', status: 'Healthy', updatedAt: '2026-04-10T09:15:00Z' },
  { id: 'svc-worker', name: 'Queue Worker', status: 'Healthy', updatedAt: '2026-04-10T10:42:30Z' },
  { id: 'svc-gateway', name: 'Edge Gateway', status: 'Degraded', updatedAt: '2026-04-10T11:05:12Z' },
]

function BrandGlyph() {
  return (
    <span
      aria-hidden="true"
      className="inline-flex size-7 items-center justify-center rounded-md border border-line-strong bg-accent-soft text-accent-text"
    >
      <Server className="size-4" />
    </span>
  )
}

function ServicesWorkspace({ title, env }: { title: string; env?: string }) {
  const { t } = useI18n()
  const tz = useTimezone()
  const toast = useToast()

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold text-text">{title}</h1>
          <p className="text-xs text-muted">
            {env ? `${t('environment')}: ${env} · ` : ''}
            {tz.timeZone}
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => toast.show({ title: t('toastTitle'), description: t('toastBody'), tone: 'info' })}
        >
          {t('showToast')}
        </Button>
      </div>
      <Card title={t('services')} icon={<Activity />} padded={false} className="overflow-hidden">
        <DataTable
          label={t('services')}
          rows={SAMPLE_SERVICES}
          getRowId={(row) => row.id}
          embedded
          columns={[
            { accessorKey: 'name', header: t('serviceCol') },
            {
              accessorKey: 'status',
              header: t('statusCol'),
              cell: ({ row }) => (
                <StatusBadge tone={row.original.status === 'Healthy' ? 'success' : 'warning'}>
                  {row.original.status}
                </StatusBadge>
              ),
            },
            {
              accessorKey: 'updatedAt',
              header: t('updatedCol'),
              cell: ({ row }) => (
                <span className="font-mono text-xs tabular-nums text-muted">
                  {tz.formatDateTime(row.original.updatedAt)}
                </span>
              ),
            },
          ]}
        />
      </Card>
    </div>
  )
}

function SidebarShellDemo({ defaultAccountOpen = false }: { defaultAccountOpen?: boolean }) {
  const { t } = useI18n()
  const toast = useToast()
  const [section, setSection] = useState<'overview' | 'services' | 'activity'>('overview')
  const [env, setEnv] = useState<'production' | 'staging'>('production')
  const [soundEnabled, setSoundEnabled] = useState(true)

  const navItems = [
    {
      id: 'overview',
      label: t('overview'),
      href: '#overview',
      icon: <LayoutDashboard />,
      onClick: (event: React.MouseEvent<HTMLAnchorElement>) => {
        event.preventDefault()
        setSection('overview')
      },
    },
    {
      id: 'services',
      label: t('services'),
      href: '#services',
      icon: <Boxes />,
      onClick: (event: React.MouseEvent<HTMLAnchorElement>) => {
        event.preventDefault()
        setSection('services')
      },
    },
    {
      id: 'activity',
      label: t('activity'),
      href: '#activity',
      icon: <ShieldCheck />,
      onClick: (event: React.MouseEvent<HTMLAnchorElement>) => {
        event.preventDefault()
        setSection('activity')
      },
    },
  ]

  const accountMenu = (
    <AccountMenu
      user={SAMPLE_USER}
      placement="sidebar"
      defaultOpen={defaultAccountOpen}
      themeOptions={{
        paletteStorageKey: 'chrome-story-palette',
        themeStorageKey: 'chrome-story-theme',
        defaultPalette: 'cobalt',
      }}
      preferencesSlot={
        <Switch
          label={t('desktopNotifications')}
          checked={soundEnabled}
          onCheckedChange={setSoundEnabled}
        />
      }
      actions={[
        {
          id: 'tokens',
          label: t('apiTokens'),
          icon: <KeyRound />,
          onSelect: () => toast.show({ title: t('apiTokens'), tone: 'info' }),
        },
      ]}
      about={SAMPLE_ABOUT}
      onLogout={() => { toast.show({ title: 'Сессия завершена', tone: 'warning' }) }}
    />
  )

  return (
    <AppShell
      mobileBrand={<SidebarBrand title={t('consoleName')} icon={<BrandGlyph />} className="h-10" />}
      mobileActions={
        <IconButton
          label={t('refresh')}
          icon={<RefreshCw aria-hidden="true" className="size-4" />}
          onClick={() => toast.show({ title: t('toastTitle'), tone: 'success' })}
        />
      }
      sidebarHeader={
        <SidebarBrand
          title={t('consoleName')}
          subtitle={t('consoleSub')}
          icon={<BrandGlyph />}
          wrapTitle
          href="#overview"
          onClick={(event) => {
            event.preventDefault()
            setSection('overview')
          }}
          action={
            <IconButton
              label={t('refresh')}
              icon={<RefreshCw aria-hidden="true" className="size-4" />}
              onClick={() => toast.show({ title: t('toastTitle'), tone: 'success' })}
            />
          }
          className="min-h-10 py-0"
        />
      }
      sidebar={({ closeNavigation }) => (
        <div className="space-y-3">
          <div className="space-y-1">
            <span className="px-2 text-[11px] font-medium uppercase tracking-wide text-muted">
              {t('environment')}
            </span>
            <div className="grid grid-cols-2 gap-1">
              {(['production', 'staging'] as const).map((item) => (
                <Button
                  key={item}
                  size="sm"
                  variant={env === item ? 'primary' : 'outline'}
                  onClick={() => {
                    setEnv(item)
                    closeNavigation()
                  }}
                >
                  {item}
                </Button>
              ))}
            </div>
          </div>
          <SidebarNav items={navItems} activeId={section} />
        </div>
      )}
      sidebarFooter={accountMenu}
    >
      <ServicesWorkspace title={navItems.find((i) => i.id === section)?.label ?? t('overview')} env={env} />
    </AppShell>
  )
}

function TopbarShellDemo({ defaultAccountOpen = false }: { defaultAccountOpen?: boolean }) {
  const { t } = useI18n()
  const toast = useToast()
  const [section, setSection] = useState<'overview' | 'services' | 'access'>('overview')

  const links = [
    { id: 'overview', label: t('overview') },
    { id: 'services', label: t('services') },
    { id: 'access', label: t('access') },
  ] as const

  return (
    <AppShell
      topbar={
        <div className="flex w-full min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
          <a
            href="#overview"
            onClick={(event) => {
              event.preventDefault()
              setSection('overview')
            }}
            className="flex shrink-0 items-center gap-2 rounded-md text-sm font-semibold text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <BrandGlyph />
            <span>{t('consoleName')}</span>
          </a>
          <nav aria-label={t('overview')} className="flex flex-wrap items-center gap-1">
            {links.map((item) => {
              const active = item.id === section
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  aria-current={active ? 'page' : undefined}
                  onClick={(event) => {
                    event.preventDefault()
                    setSection(item.id)
                  }}
                  className={
                    active
                      ? 'rounded-md bg-selected px-2.5 py-1.5 text-sm font-medium text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus'
                      : 'rounded-md px-2.5 py-1.5 text-sm text-muted hover:bg-hover hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus'
                  }
                >
                  {item.label}
                </a>
              )
            })}
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <AccountMenu
              user={SAMPLE_USER}
              placement="topbar"
              defaultOpen={defaultAccountOpen}
              themeOptions={{
                paletteStorageKey: 'chrome-story-topbar-palette',
                themeStorageKey: 'chrome-story-topbar-theme',
                defaultPalette: 'emerald',
              }}
              about={SAMPLE_ABOUT}
              onLogout={() => { toast.show({ title: 'Сессия завершена', tone: 'warning' }) }}
            />
          </div>
        </div>
      }
    >
      <ServicesWorkspace title={links.find((l) => l.id === section)?.label ?? t('overview')} />
    </AppShell>
  )
}

function Providers({ children }: { children: React.ReactNode }) {
  return (
    <I18nProvider>
      <TimezoneProvider storageKey="chrome-story-timezone">
        <ToastProvider>{children}</ToastProvider>
      </TimezoneProvider>
    </I18nProvider>
  )
}

const meta: Meta = {
  title: 'Chrome/AppShell & AccountMenu',
  parameters: {
    layout: 'fullscreen',
  },
}

export default meta

export const SidebarShell: StoryObj = {
  render: () => (
    <Providers>
      <SidebarShellDemo />
    </Providers>
  ),
}

export const SidebarShellWithAccountMenuOpen: StoryObj = {
  render: () => (
    <Providers>
      <SidebarShellDemo defaultAccountOpen />
    </Providers>
  ),
}

export const HorizontalTopbarShell: StoryObj = {
  render: () => (
    <Providers>
      <TopbarShellDemo />
    </Providers>
  ),
}

export const HorizontalTopbarWithAccountMenuOpen: StoryObj = {
  render: () => (
    <Providers>
      <TopbarShellDemo defaultAccountOpen />
    </Providers>
  ),
}

function CompactAccountMenuDemo({ showPreferences, confirmLogout }: {
  showPreferences: boolean
  confirmLogout: boolean
}) {
  const { t } = useI18n()
  const toast = useToast()
  const [soundEnabled, setSoundEnabled] = useState(true)

  return (
    <main className="min-h-screen bg-bg text-text">
      <div className="flex items-center justify-end gap-2 border-b border-line bg-panel p-3">
        <IconButton
          label={t('refresh')}
          icon={<RefreshCw aria-hidden="true" className="size-4" />}
          onClick={() => toast.show({ title: t('toastTitle'), tone: 'success' })}
        />
        <AccountMenu
          user={SAMPLE_USER}
          defaultOpen
          themeOptions={{
            paletteStorageKey: 'compact-account-palette',
            themeStorageKey: 'compact-account-theme',
            defaultPalette: 'cobalt',
          }}
          preferencesSlot={showPreferences ? (
            <Switch
              label={t('desktopNotifications')}
              checked={soundEnabled}
              onCheckedChange={setSoundEnabled}
            />
          ) : undefined}
          actions={[{ label: t('apiTokens'), icon: <KeyRound />, onSelect: () => toast.show({ title: t('apiTokens'), tone: 'info' }) }]}
          about={SAMPLE_ABOUT}
          confirmLogout={confirmLogout}
          onLogout={() => { toast.show({ title: t('sessionEnded'), tone: 'info' }) }}
        />
      </div>
    </main>
  )
}

export const CompactAccountMenu: StoryObj<{ showPreferences: boolean; confirmLogout: boolean }> = {
  args: { showPreferences: true, confirmLogout: true },
  render: ({ showPreferences, confirmLogout }) => (
    <Providers>
      <CompactAccountMenuDemo showPreferences={showPreferences} confirmLogout={confirmLogout} />
    </Providers>
  ),
}

const accountPaletteOptions = {
  paletteStorageKey: 'account-palette-preview',
  themeStorageKey: 'account-scheme-preview',
  recentCustomThemesStorageKey: 'account-recent-preview',
  defaultPalette: 'violet',
} as const

const accountLanguageOptions = {
  defaultLanguage: 'en',
  fallbackLanguage: 'en',
  languageNames: { uz: 'Oʻzbekcha', de: 'Deutsch' },
  uiMessages: { accountLanguage: { uz: 'Til', de: 'Sprache' } },
} as const
const { Provider: ThreeLanguageProvider } = createI18n({}, {
  ...accountLanguageOptions, storageKey: 'account-three-languages', languages: ['ru', 'en', 'uz'],
})
const { Provider: FourLanguageProvider } = createI18n({}, {
  ...accountLanguageOptions, storageKey: 'account-four-languages', languages: ['ru', 'en', 'uz', 'de'],
})

function AccountPalettePreview() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const recent = [{ accent: '#417ACC' }, { accent: '#B97C42', tintSurfaces: true }, { accent: '#27805F' }]
    localStorage.setItem(accountPaletteOptions.recentCustomThemesStorageKey, recent.map(serializeTheme).join(','))
    setReady(true)
  }, [])

  return (
    <main className="min-h-dvh bg-bg p-3 text-text">
      <div className="flex justify-end">
        {ready && <AccountMenu user={SAMPLE_USER} defaultOpen themeOptions={accountPaletteOptions} onLogout={() => {}} />}
      </div>
    </main>
  )
}

export const AccountMenuThreeLanguages: StoryObj = {
  render: () => <ThreeLanguageProvider><AccountPalettePreview /></ThreeLanguageProvider>,
}

export const AccountMenuFourLanguages: StoryObj = {
  render: () => <FourLanguageProvider><AccountPalettePreview /></FourLanguageProvider>,
}

function SidebarSearchPreview({ wrapTitle = false }: { wrapTitle?: boolean }) {
  const [searchOpen, setSearchOpen] = useState(false)
  const [section, setSection] = useState('Overview')
  return (
    <AppShell
      navigationLabel={wrapTitle ? 'Navigation for scheduled operations and maintenance windows' : 'Navigation'}
      sidebar={<SidebarNav items={[{ id: 'overview', label: 'Overview', href: '#overview' }]} />}
      sidebarHeaderAction={<IconButton label="Refresh overview" icon={<RefreshCw aria-hidden="true" />} onClick={() => setSection('Overview')} />}
      appSwitcher={{
        apps: [{ id: 'workspace', name: 'Workspace', href: '#overview', current: true }],
        brandTitle: wrapTitle ? 'Scheduled job overview' : 'Workspace',
        wrapTitle,
      }}
      sidebarSearch={({ closeNavigation }) => (
        <SidebarSearchTrigger onClick={() => { closeNavigation(); setSearchOpen(true) }} />
      )}
    >
      <h1 className="text-xl font-semibold">{section}</h1>
      <CommandPalette
        open={searchOpen}
        onOpenChange={setSearchOpen}
        trigger={null}
        commands={[{ id: 'activity', label: 'Show activity', onSelect: () => setSection('Activity') }]}
      />
    </AppShell>
  )
}

const { Provider: SidebarPreviewLanguage } = createI18n({}, {
  storageKey: 'sidebar-search-preview-language', defaultLanguage: 'en',
})

export const SidebarSearchSingleLine: StoryObj = {
  render: () => <SidebarPreviewLanguage><SidebarSearchPreview /></SidebarPreviewLanguage>,
}

export const SidebarSearchWrappedTitle: StoryObj = {
  render: () => <SidebarPreviewLanguage><SidebarSearchPreview wrapTitle /></SidebarPreviewLanguage>,
}
