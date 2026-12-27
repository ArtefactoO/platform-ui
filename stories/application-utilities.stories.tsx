import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import {
  AppShell, Button, CommandPalette, ErrorBoundary, Pagination, PersonalApiKeysDialog, SessionStatePage,
  type AppSwitcherItem, type PersonalApiKey, type PersonalApiKeysAdapter,
} from '@artefactoo/platform-ui-react'
import { Activity, Boxes, KeyRound, LayoutDashboard } from '@artefactoo/platform-ui-react/icons'
import { createI18n } from '@artefactoo/platform-ui-react/i18n'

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

function SwitcherExample() {
  const [active, setActive] = useState('ops')
  const app = apps.find(({ id }) => id === active) ?? apps[0]
  return (
    <AppShell
      appSwitcher={{ apps, currentAppId: active, onSelect: ({ id }) => setActive(id) }}
      sidebar={<p className="px-3 py-2 text-sm text-muted">{app.description}</p>}
      mobileBrand={app.name}
    >
      <section id={app.id} className="space-y-2">
        <h1 className="text-xl font-semibold">{app.name}</h1>
        <p className="text-sm text-muted">{app.description}</p>
      </section>
    </AppShell>
  )
}

export const AppSwitcherExample: Story = { name: 'AppSwitcher', render: () => <SwitcherExample /> }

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
    list: async () => keys,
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
      <PersonalApiKeysDialog open={open} onClose={() => setOpen(false)} ownerId="example-user" adapter={adapter} roles={roles} maxExpiresAt="2030-01-01T12:00:00Z" />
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
