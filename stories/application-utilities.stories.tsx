import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import {
  AppShell, Button, CommandPalette, ErrorBoundary, IconButton, Pagination,
  PersonalApiKeysDialog, SessionStatePage, SidebarNav, ThemedBrandMark,
  type AppSwitcherItem, type PersonalApiKey, type PersonalApiKeysAdapter,
} from '@sintezza/platform-ui-react'
import { Activity, Boxes, KeyRound, LayoutDashboard, RefreshCw } from '@sintezza/platform-ui-react/icons'
import { createI18n } from '@sintezza/platform-ui-react/i18n'

const { Provider } = createI18n({}, { storageKey: 'utilities-story-language', defaultLanguage: 'en' })

const meta: Meta = {
  title: 'Patterns/Application Utilities',
  parameters: { layout: 'fullscreen' },
  decorators: [(Story) => <Provider><Story /></Provider>],
}
export default meta
type Story = StoryObj<typeof meta>

const apps: readonly AppSwitcherItem[] = [
  { id: 'ops', name: 'Ops Console', description: 'Review services and activity', href: '#ops', icon: <LayoutDashboard />, current: true },
  { id: 'inventory', name: 'Inventory', description: 'Browse managed resources', href: '#inventory', icon: <Boxes /> },
]

const consoleMark = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 32 32"><rect x="2" y="2" width="28" height="28" rx="6" fill="slategray"/><path d="m8 10 6 6-6 6m9 0h7" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
)
const inventoryMark = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><rect x="1" y="1" width="18" height="18" rx="4" fill="dimgray"/><path d="M5 6h10v8H5zM8 9h4" fill="none" stroke="white" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
)
const switcherApps: readonly AppSwitcherItem[] = [
  { ...apps[0], icon: <ThemedBrandMark baseSrc={consoleMark} size={20} glow={{ intensity: 0 }} /> },
  { ...apps[1], icon: <img src={inventoryMark} width={20} height={20} alt="" /> },
  { id: 'monitoring', name: 'Monitoring', href: '#monitoring', icon: <Activity /> },
]

function SwitcherExample({
  topbar = false, longTitle = false, wrapTitle = false,
}: { topbar?: boolean; longTitle?: boolean; wrapTitle?: boolean }) {
  const [active, setActive] = useState('ops')
  const [refreshed, setRefreshed] = useState(false)
  const app = switcherApps.find(({ id }) => id === active) ?? switcherApps[0]
  const refresh = (
    <IconButton
      label="Refresh"
      icon={<RefreshCw aria-hidden="true" className="size-4" />}
      onClick={() => setRefreshed(true)}
    />
  )
  return (
    <AppShell
      appSwitcher={{
        apps: switcherApps,
        currentAppId: active,
        variant: 'brand',
        brandIcon: active === 'ops' ? <ThemedBrandMark baseSrc={consoleMark} size={28} glow={{ intensity: 0 }} /> : undefined,
        brandTitle: longTitle && active === 'ops' ? 'Operations and Monitoring' : undefined,
        wrapTitle,
        onSelect: ({ id }) => {
          setActive(id)
          setRefreshed(false)
        },
      }}
      sidebar={topbar ? undefined : (
        <SidebarNav items={[{ id: 'overview', label: 'Overview', href: '#overview', icon: <LayoutDashboard /> }]} activeId="overview" />
      )}
      sidebarHeaderAction={refresh}
      mobileBrand={app.name}
      topbar={topbar ? <div className="ml-auto">{refresh}</div> : undefined}
    >
      <section id="overview" className="space-y-2">
        <h1 id={app.id} className="text-xl font-semibold">{app.name}</h1>
        <p className="text-sm text-muted">{app.description}</p>
        <p role="status" className="text-sm text-muted">{refreshed ? 'Workspace refreshed.' : ''}</p>
      </section>
    </AppShell>
  )
}

export const AppSwitcherExample: Story = { name: 'AppSwitcher', render: () => <SwitcherExample /> }
export const AppSwitcherWrappedTitle: Story = { render: () => <SwitcherExample longTitle wrapTitle /> }
export const AppSwitcherTruncatedTitle: Story = { render: () => <SwitcherExample longTitle /> }
export const AppSwitcherTopbar: Story = { render: () => <SwitcherExample topbar /> }

function PaletteExample({ initialError = false }: { initialError?: boolean }) {
  const [open, setOpen] = useState(true)
  const [retried, setRetried] = useState(false)
  const [selected, setSelected] = useState(false)
  return (
    <main className="min-h-dvh bg-bg p-4 text-text sm:p-6">
      <h1 className="mb-3 text-lg font-semibold">Find an action</h1>
      <CommandPalette
        open={open}
        onOpenChange={setOpen}
        loading={!initialError && !retried}
        error={initialError && !retried ? 'Could not load additional commands.' : undefined}
        onRetry={() => setRetried(true)}
        apps={apps}
        commands={[{ id: 'activity', label: 'Open activity', description: 'Review recent changes', icon: <Activity />, onSelect: () => setSelected(true) }]}
      />
      <p className="mt-4 text-sm text-muted">{selected ? 'Activity selected.' : 'Search available commands and applications.'}</p>
    </main>
  )
}

export const CommandPaletteLoading: Story = { render: () => <PaletteExample /> }
export const CommandPaletteError: Story = { render: () => <PaletteExample initialError /> }

function SessionExample() {
  const [checking, setChecking] = useState(false)
  return (
    <SessionStatePage
      appName="Ops Console"
      brandIcon={<LayoutDashboard />}
      kind={checking ? 'checking' : 'expired'}
      primaryAction={checking ? null : <Button onClick={() => setChecking(true)}>Sign in</Button>}
      secondaryAction={checking ? <Button variant="outline" onClick={() => setChecking(false)}>Cancel</Button> : undefined}
    />
  )
}

export const SessionState: Story = { render: () => <SessionExample /> }

const sessionApps: readonly AppSwitcherItem[] = [
  { id: 'console', name: 'Console', href: '?id=templates-operations-console--default', current: true },
  { id: 'analytics', name: 'Analytics', href: '?id=visual-enrichment--microvisualizations' },
  { id: 'settings', name: 'Settings', href: '?id=visual-enrichment--configuration' },
  { id: 'status', name: 'Status', href: '?id=components-states--status-tones' },
]

const sessionIcons = {
  svg: <LayoutDashboard />,
  image: <img src={consoleMark} alt="" />,
  activeImage: undefined,
  none: undefined,
}

const sessionAppsWithIcon = sessionApps.map(app => (
  app.current ? { ...app, icon: sessionIcons.image } : app
))

export const SessionStateForbidden: StoryObj<{ appName: string; icon: keyof typeof sessionIcons }> = {
  args: { appName: 'Console', icon: 'svg' },
  argTypes: { icon: { control: 'select', options: Object.keys(sessionIcons) } },
  render: ({ appName, icon }) => (
    <SessionStatePage
      kind="forbidden"
      appName={appName}
      brandIcon={sessionIcons[icon]}
      apps={icon === 'activeImage' ? sessionAppsWithIcon : sessionApps}
      primaryAction={null}
    />
  ),
}

function ActivitySection({ unavailable }: { unavailable: boolean }) {
  if (unavailable) throw new Error('Demo activity section')
  return <p className="text-sm text-muted">The activity section is ready.</p>
}
function BoundaryExample() {
  const [unavailable, setUnavailable] = useState(true)
  return (
    <main className="min-h-dvh bg-bg p-4 text-text sm:p-6">
      <section className="mx-auto max-w-xl">
        <h1 className="mb-3 text-lg font-semibold">Activity</h1>
        <ErrorBoundary onReset={() => setUnavailable(false)}>
          <ActivitySection unavailable={unavailable} />
        </ErrorBoundary>
      </section>
    </main>
  )
}

export const ErrorBoundaryExample: Story = { name: 'ErrorBoundary', render: () => <BoundaryExample /> }

const roles = [{ value: 'read', label: 'Read only' }, { value: 'write', label: 'Read and write' }]
function KeysExample() {
  const [open, setOpen] = useState(true)
  const [keys, setKeys] = useState<readonly PersonalApiKey[]>([
    { id: 'export', name: 'Activity export', role: 'read', expiresAt: '2027-01-15T12:00:00Z' },
  ])
  const adapter: PersonalApiKeysAdapter = {
    list: async () => ({ keys, ownerId: 'example-user' }),
    create: async (_owner, input) => {
      setKeys((previous) => [...previous, { id: String(previous.length), ...input }])
      return { secret: 'example-value-for-preview' } // sec-ok: illustrative value and no backing service
    },
    rotate: async () => ({ secret: 'example-rotated-value' }), // sec-ok: illustrative value and no backing service
    revoke: async (_owner, id) => setKeys((previous) => previous.filter((key) => key.id !== id)),
  }
  return (
    <main className="min-h-dvh bg-bg p-4 text-text sm:p-6">
      <h1 className="mb-3 text-lg font-semibold">Account access</h1>
      <Button variant="outline" onClick={() => setOpen(true)}><KeyRound aria-hidden="true" className="size-4" /> Manage keys</Button>
      <PersonalApiKeysDialog open={open} onClose={() => setOpen(false)} ownerId="example-user" adapter={adapter} roles={roles} maxExpiresAt="2030-01-01T12:00:00Z" revalidateOnFocus />
    </main>
  )
}
export const PersonalApiKeys: Story = { render: () => <KeysExample /> }

const records = ['Activity export', 'Inventory sync', 'Access review', 'Status report', 'Release notes', 'Audit export']
function PaginationExample() {
  const [page, setPage] = useState(1)
  const [count, setCount] = useState(2)
  return (
    <main className="min-h-dvh space-y-6 bg-bg p-4 text-text sm:p-6">
      <section className="mx-auto max-w-xl">
        <h1 className="mb-3 text-lg font-semibold">Scheduled exports</h1>
        <ul className="mb-3 divide-y divide-line border-y border-line text-sm">
          {records.slice((page - 1) * 2, page * 2).map((record) => <li key={record} className="py-2">{record}</li>)}
        </ul>
        <Pagination page={page} pageCount={3} onPageChange={setPage} />
      </section>
      <section className="mx-auto max-w-xl">
        <h2 className="mb-3 font-semibold">All exports</h2>
        <ul className="mb-3 divide-y divide-line border-y border-line text-sm">
          {records.slice(0, count).map((record) => <li key={record} className="py-2">{record}</li>)}
        </ul>
        <Pagination mode="cursor" count={count} total={records.length} hasMore={count < records.length} onLoadMore={() => setCount(count + 2)} />
      </section>
    </main>
  )
}

export const PaginationControls: Story = { name: 'Pagination', render: () => <PaginationExample /> }
