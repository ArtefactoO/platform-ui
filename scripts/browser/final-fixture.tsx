import React, { useState } from 'react'
import {
  AppShell, Button, Dialog, HelpTip, NotificationBell, PageSurfaceHeader, SaveBar, SidebarNav, StatTile,
  ToastProvider, useToast, type SidebarNavItem,
} from '@sintezza/platform-ui-react'
import { createI18n } from '@sintezza/platform-ui-react/i18n'
import { Activity, Settings } from '@sintezza/platform-ui-react/icons'

const { Provider } = createI18n({}, { storageKey: 'fixture-final-language', defaultLanguage: 'en' })

function Surface() {
  const toast = useToast()
  const [dialog, setDialog] = useState<'default' | 'danger' | 'confirmed' | null>(null)
  const [reason, setReason] = useState('')
  const [followUp, setFollowUp] = useState(false)
  const [mobile, setMobile] = useState(true)
  const [dirty, setDirty] = useState(true)
  const [guard, setGuard] = useState(false)
  const [activity, setActivity] = useState('overview')
  const [action, setAction] = useState('none')
  const navigation: readonly SidebarNavItem[] = [
    { id: 'overview', label: 'Overview', href: '#overview', icon: <Activity />,
      trailing: '4', ariaDescription: '4 pending changes', onClick: event => { event.preventDefault(); setActivity('overview') } },
    { id: 'settings', label: 'Settings', href: '#settings', icon: <Settings />,
      onClick: event => { event.preventDefault(); setActivity('settings') } },
  ]
  const closeEditor = () => setDialog(null)
  const save = () => { setDirty(false); closeEditor() }
  const typed = dialog === 'confirmed'
  const saveBar = <SaveBar open={dirty} beforeUnload={guard} tone={typed ? 'danger' : dialog ?? 'default'} onSave={save}
    confirm={typed ? { expected: 'archive-17', placeholder: 'archive-17' } : undefined}
    reason={typed ? { value: reason, onChange: setReason, collapsible: true } : undefined}
    onDiscard={typed ? closeEditor : undefined} />

  return (
    <AppShell
      sidebar={<SidebarNav groups={[{ id: 'workspace', label: 'Workspace', items: navigation }]} activeId={activity} />}
      topbar={<NotificationBell />}
      mobileBottomNav={mobile ? navigation : undefined}
      mobileBottomNavActiveId={activity}
    >
      <PageSurfaceHeader title="Operations" breadcrumbs={[
        { label: 'Workspaces', href: '#workspaces', onClick: event => { event.preventDefault(); setAction('breadcrumb') } },
        { label: 'Daily review' },
      ]} />
      <div className="fixture-final-controls">
        <Button variant="warning" onClick={() => setAction('restart')}>Restart service</Button>
        <Button variant="warning" loading onClick={() => setAction('unexpected')}>Restart in progress</Button>
        <Button onClick={() => { setDialog('default'); setDirty(true) }}>Open editor</Button>
        <Button onClick={() => { setDialog('danger'); setDirty(true) }}>Open danger editor</Button>
        <Button onClick={() => { setDialog('confirmed'); setReason(''); setDirty(true) }}>Open archive editor</Button>
        <Button onClick={() => setGuard(value => !value)}>Toggle leave warning</Button>
        <Button onClick={() => setMobile(value => !value)}>Toggle bottom navigation</Button>
        <Button onClick={() => toast.show({
          id: 'event', title: 'Changes saved', description: 'The service is ready.', tone: 'success', duration: null,
          action: { label: 'Undo change', onAct: () => setAction('undo') },
        })}>Send notification</Button>
        <Button onClick={() => toast.show({
          id: 'follow-up', title: 'Review available', tone: 'info', duration: null,
          action: { label: 'Review operation', onAct: () => setFollowUp(true) },
        })}>Send dialog action</Button>
        <output aria-label="Last action">{action}</output>
      </div>
      <div className="fixture-final-metrics">
        <StatTile label="Capacity" value="12 / 15" unit="GB" tone="warn" animated />
        <StatTile label="Latency" value={0} unit="ms" tone="warn" />
        <StatTile label="Pending" value="" unit="ms" />
      </div>
      {!dialog && saveBar}
      <Dialog title="Edit operations" open={dialog !== null} onClose={closeEditor} scrollLock="css">
        <div className="fixture-final-controls">
          <HelpTip label="About pending changes" side="bottom">
            <p>Changes apply after saving.</p><a href="#details">Read details</a>
          </HelpTip>
          <Button variant="outline">A second control</Button>
        </div>
        {dialog && saveBar}
      </Dialog>
      <Dialog title="Review operation" open={followUp} onClose={() => setFollowUp(false)} scrollLock="css">
        <Button>Review details</Button>
      </Dialog>
    </AppShell>
  )
}

export function FinalFixture({ position }: { position: 'bottom-center' | 'bottom-right' }) {
  return <Provider><ToastProvider position={position} keepHistory={2}><Surface /></ToastProvider></Provider>
}
