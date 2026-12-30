import { createRef } from 'react'
import type { PaletteId } from '@sintezza/platform-ui-core'
import { AccountMenu, CopyButton, ExpandableError, RelativeTime, ChangeMark, ConfirmDialog, Countdown, DataTable, DiffBlock, FirstRunSetupDialog,
  SecretRevealDialog, Select, type DataTableHandle, type SelectOptionGroup } from '@sintezza/platform-ui-react'
import { createThemeController, initTheme, type ThemeControllerOptions } from '@sintezza/platform-ui-react/theme'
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

const customPalettes = [{ id: 'mist', label: 'Mist', accent: '#725591' }] as const
const themeOptions: ThemeControllerOptions<typeof customPalettes> = {
  paletteStorageKey: 'example-palette', themeStorageKey: 'example-theme',
  defaultPalette: 'mist', customPalettes,
}
const builtinOptions: ThemeControllerOptions = { paletteStorageKey: 'example-palette', themeStorageKey: 'example-theme' }
export const initialize = () => initTheme(themeOptions)
export const readBuiltinPalette = (): PaletteId => createThemeController(builtinOptions).readPreferences().palette
export const readCustomPalette = (): PaletteId | 'mist' => createThemeController(themeOptions).readPreferences().palette
// @ts-expect-error A controller configured with custom palettes can return a custom ID.
export const readCustomAsBuiltin = (): PaletteId => createThemeController(themeOptions).readPreferences().palette
const ref = createRef<DataTableHandle>()
const optionGroup: SelectOptionGroup = { label: 'State', options: [{ value: 'open', label: 'Open' }] }

export const componentUpdates = <AppShell sidebarStatus={<span>Ready</span>}>
  <AccountMenu user={{ name: 'Operator' }} themeOptions={themeOptions} confirmLogout={false} onLogout={() => {}} />
  <CopyButton value="sample" variant="outline">Copy</CopyButton>
  <ExpandableError text="Error" collapseThreshold={0} />
  <RelativeTime value={0} style="long" />
  <StatTile label="Jobs" value={3} layout="inline" iconPosition="start" />
  <FirstRunSetupDialog themeOptions={themeOptions} />
  <Select options={[optionGroup, { value: 'any', label: 'Any' }]} />
  <Countdown deadline={0} onExpire={() => ref.current?.focusRow('one')} />
  <ChangeMark kind="change" />
  <DiffBlock lines={[{ type: 'change', content: 'state' }]} />
  <ConfirmDialog open={false} onClose={() => {}} onConfirm={() => {}} title="Remove?"
    tone="danger" role="alertdialog" confirmLabel="Remove" />
  <SecretRevealDialog open={false} onClose={() => {}} title="Result" value={null} warning="Save the result"
    verifying verificationError={<span>Try again</span>} onRetryVerify={() => {}} />
  <DataTable ref={ref} label="Items" rows={[{ id: 'one' }]} columns={[{ accessorKey: 'id' }]}
    getRowId={row => row.id} onColumnSizingChange={() => {}} />
</AppShell>
