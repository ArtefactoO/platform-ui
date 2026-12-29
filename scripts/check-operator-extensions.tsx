import {
  AppShell, Breadcrumbs, Button, HelpTip, NotificationBell, PageSurfaceHeader, SaveBar,
  AppSwitcher, Drawer, RemoteAppIcon, SidebarNav, StatTile, TargetSelector, ToastProvider,
  createAppSwitcherItems, useNotificationFeed, useOnboarding,
  type CreateAppSwitcherItemsOptions, type RuntimeAppConfig, type TargetSelectorItem, type TargetSelectorProps,
  type BreadcrumbItem, type NotificationEntry, type SaveBarConfirm, type SaveBarReason, type SidebarNavGroup, type SidebarNavItem,
} from '@sintezza/platform-ui-react'

const items: readonly SidebarNavItem[] = [
  { id: 'ops', href: '#ops', label: 'Operations', trailing: 2, ariaDescription: '2 pending changes' },
]
const groups: readonly SidebarNavGroup[] = [{ id: 'work', label: 'Workspace', items }]
const crumbs: readonly BreadcrumbItem[] = [{ label: 'Workspaces', href: '#workspaces' }, { label: 'Operations' }]

const confirm = { expected: 'archive-17', placeholder: 'archive-17' } satisfies SaveBarConfirm
const reason = { value: '', onChange: () => {}, collapsible: true } satisfies SaveBarReason

export function OperatorExtensions() {
  const { entries, clearHistory } = useNotificationFeed()
  const latest: NotificationEntry | undefined = entries[0]
  return (
    <ToastProvider keepHistory={20}>
      <AppShell sidebar={<SidebarNav groups={groups} />} mobileBottomNav={items} mobileBottomNavActiveId="ops">
        <PageSurfaceHeader title="Operations" breadcrumbs={crumbs} actions={<NotificationBell />} />
        <PageSurfaceHeader title="Settings" breadcrumbs={<Breadcrumbs items={crumbs} />} />
        <StatTile label="Disk" value="12 / 15" unit="GB" />
        <HelpTip label="About this metric">{latest?.title}</HelpTip>
        <Button variant="warning" loading>Restart</Button>
        <SaveBar beforeUnload open tone="danger" confirm={confirm} reason={reason} onSave={() => clearHistory({ keepPersistentActions: true })} />
      </AppShell>
    </ToastProvider>
  )
}

export function OnboardingActions() {
  const controls = useOnboarding()
  return <>
    <button onClick={controls?.restartTour}>Restart</button>
    <button onClick={() => controls?.restartTour?.()}>Restart welcome</button>
    <button onClick={() => controls?.restartTour?.('context')}>Restart context</button>
    <button onClick={() => controls?.startTour?.('context')}>Start context</button>
  </>
}

const apps: readonly RuntimeAppConfig[] = [{ id: 'ops', name: 'Operations', url: '/' }]
const switcher = { apps, currentId: 'ops', currentIcon: <RemoteAppIcon src="/mark.svg" /> } satisfies CreateAppSwitcherItemsOptions
const targets: readonly TargetSelectorItem[] = [{ id: 'north', name: 'North', status: 'ready' }]
const selector = { items: targets, selectedId: 'north', onSelect: () => {} } satisfies TargetSelectorProps

export function TargetControls() {
  return <>
    <AppSwitcher variant="header" apps={createAppSwitcherItems(switcher)} />
    <TargetSelector {...selector}>
      <Drawer title="Edit target" open onClose={() => {}}>
        <SaveBar placement="drawer" summary="2 configuration changes" targetLabel="North" open onSave={() => {}} />
      </Drawer>
    </TargetSelector>
  </>
}
