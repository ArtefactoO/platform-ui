import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  AppShell, Button, Dialog, HelpTip, NotificationBell, PageSurfaceHeader, SaveBar, SidebarNav, StatTile,
  ToastProvider, useToast, type SidebarNavItem,
} from '@sintezza/platform-ui-react'
import { createI18n } from '@sintezza/platform-ui-react/i18n'
import { Activity, Settings } from '@sintezza/platform-ui-react/icons'

const { Provider } = createI18n({}, { storageKey: 'operator-extensions-language' })

const meta = { title: 'Operator extensions', parameters: { layout: 'fullscreen' } } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

function Console() {
  const { show } = useToast()
  const [dialog, setDialog] = useState(false)
  const [reason, setReason] = useState('')
  const [active, setActive] = useState('metrics')
  const items: readonly SidebarNavItem[] = [
    { id: 'metrics', href: '#metrics', label: 'Метрики', icon: <Activity />, trailing: 2, ariaDescription: 'Два активных отчета',
      onClick: event => { event.preventDefault(); setActive('metrics') } },
    { id: 'settings', href: '#settings', label: 'Настройки', icon: <Settings />,
      onClick: event => { event.preventDefault(); setActive('settings') } },
  ]
  return (
    <AppShell sidebar={<SidebarNav groups={[{ id: 'workspace', label: 'Рабочая область', items }]} activeId={active} />}
      topbar={<NotificationBell />} mobileBottomNav={items} mobileBottomNavActiveId={active}>
      <PageSurfaceHeader title="Обзор" breadcrumbs={[{ label: 'Рабочие области', href: '#workspaces' }, { label: 'Обзор' }]} />
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <StatTile label="Доступная емкость" value="12 / 15" unit="ГБ" tone="warn" />
        <HelpTip label="Как рассчитана емкость">Доступное место без учета системных разделов.</HelpTip>
        <Button variant="warning" loading>Перезапуск</Button>
        <Button onClick={() => { setReason(''); setDialog(true) }}>Удалить правило</Button>
      </div>
      <Dialog open={dialog} onClose={() => setDialog(false)} title="Удалить правило" scrollLock="css">
        <p>Правило <code>archive-17</code> будет удалено.</p>
        <SaveBar open tone="danger" confirm={{ expected: 'archive-17', placeholder: 'archive-17' }}
          reason={{ value: reason, onChange: setReason, collapsible: true }} saveLabel="Удалить" onSave={() => {
          setDialog(false)
          show({ title: 'Правило удалено', tone: 'success' })
        }} onDiscard={() => setDialog(false)} />
      </Dialog>
    </AppShell>
  )
}

export const MobileNavigationAndFeedback: Story = {
  render: () => <Provider><ToastProvider position="bottom-right" keepHistory><Console /></ToastProvider></Provider>,
}
