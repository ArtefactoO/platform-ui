import React, { useState } from 'react'
import {
  AccountMenu, AppShell, Button, Dialog, Drawer, DropdownMenu, DropdownMenuItem, IconButton, Input, SaveBar,
  Select, TargetSelector, ToastProvider, createAppSwitcherItems, useToast, type TargetSelectorItem,
} from '@sintezza/platform-ui-react'
import { Settings } from '@sintezza/platform-ui-react/icons'

const initial: TargetSelectorItem[] = [
  { id: 'a', name: 'Alpha', status: 'failed', environment: 'West', detail: 'Replication paused' },
  { id: 'b', name: 'Beta', status: 'ready', environment: 'East', detail: 'Replication active' },
  { id: 'c', name: 'Gamma', status: 'warning', environment: 'West', detail: 'Replication lag' },
]
const more = Array.from({ length: 10 }, (_, index) => ({ id: `extra-${index}`, name: `Replica ${index}`, status: 'ready', environment: 'North' }))

function ModalTargets() {
  const [selected, setSelected] = useState('b')
  const [activations, setActivations] = useState(0)
  return <TargetSelector items={initial} selectedId={selected} railBreakpoint={2000}
    onSelect={id => { setSelected(id); setActivations(count => count + 1) }}>
    <p data-result="modal-target-activations">{activations}</p>
  </TargetSelector>
}

function Surface({ nonce }: { nonce?: string }) {
  const toast = useToast()
  const [selected, setSelected] = useState('b')
  const [items, setItems] = useState(initial)
  const [drawer, setDrawer] = useState(false)
  const [dialog, setDialog] = useState(false)
  const [choice, setChoice] = useState('one')
  const [action, setAction] = useState('none')
  return (
    <AppShell className="fixture-target-shell" appSwitcher={{
      variant: 'header',
      apps: createAppSwitcherItems({
        apps: [
          { id: 'tools', url: '#workspace', name: 'Tools' },
          { id: 'remote', url: '/remote', name: 'Remote app' },
          { id: 'other', url: '/other', name: 'Other app' },
        ],
        currentId: 'tools', currentIcon: null, defaultIcon: <span aria-hidden="true">Fallback</span>,
      }),
      brandIcon: <img alt="" src="/mark.svg" height="24" width="24" />,
    }} topbar={<div className="fixture-target-controls">
      <AccountMenu user={{ name: 'OperatorWithAnUnusuallyLongNameWithoutSpaces' }} placement="topbar"
        timezone="Asia/Kolkata" onTimezoneChange={() => {}} />
      <Select className="fixture-target-select" nonce={nonce} aria-label="View" value={choice} onValueChange={setChoice}
        options={[{ value: 'one', label: 'One' }, { value: 'two', label: 'Two' }]} />
      <DropdownMenu align="end" trigger={<IconButton label="Actions" icon={<Settings aria-hidden="true" />} />}>
        <DropdownMenuItem onSelect={() => setAction('done')}>Run action</DropdownMenuItem>
      </DropdownMenu>
    </div>}>
      <h1 id="workspace">Workspace</h1>
      <div className="fixture-target-actions">
        <Button onClick={() => setItems(current => current.length === initial.length ? [...more, ...initial] : initial.slice().reverse())}>Toggle targets</Button>
        <Button onClick={() => toast.show({ id: 'result', title: 'Request queued', description: 'The result will appear in the activity feed.', duration: 0 })}>Show notice</Button>
        <Button onClick={() => setDrawer(true)}>Edit target</Button>
        <Button onClick={() => setDialog(true)}>Review targets</Button>
      </div>
      <TargetSelector items={items} selectedId={selected} onSelect={setSelected}>
        <p data-result="selection">{selected}</p>
        <Input aria-label="Outside target list" />
      </TargetSelector>
      <p data-result="action">{action}</p>
      <Drawer title="Edit target" open={drawer} onClose={() => setDrawer(false)}>
        <Input aria-label="First field" />
        <ModalTargets />
        <div className="fixture-target-spacer" aria-hidden="true" />
        <Input aria-label="Last field" />
        <SaveBar open={drawer} placement="drawer" summary="2 configuration changes" targetLabel="Beta / East"
          onDiscard={() => setDrawer(false)} onSave={() => setDrawer(false)} />
      </Drawer>
      <Dialog title="Review targets" open={dialog} onClose={() => setDialog(false)}>
        <ModalTargets />
      </Dialog>
    </AppShell>
  )
}

export function TargetFixture({ nonce }: { nonce?: string }) {
  return <ToastProvider><Surface nonce={nonce} /></ToastProvider>
}
