import React, { useEffect, useState } from 'react'
import {
  Button, Checkbox, CopyButton, DataTable, Dialog, FirstRunSetupDialog, OnboardingTour, Popover,
  SaveBar, SegmentedMeter, ToastProvider, useListHotkeys, useNotificationFeed, useToast, type ColumnDef, type OnboardingItem,
} from '@sintezza/platform-ui-react'

const reviewIds = ['one', 'two', 'three']

function PopoverReview() {
  const [selectedId, setSelectedId] = useState('one')
  const [event, setEvent] = useState('ready')
  useListHotkeys({
    ids: reviewIds, selectedId, loop: true,
    onSelect: id => { setSelectedId(id); setEvent(id) },
    onOpen: id => setEvent(`open ${id}`),
    onClear: () => setEvent('clear'),
  })
  return <>
    <Popover label="Review options" trigger={<Button>Open options</Button>}>
      <p>Popover text</p>
      <Button>Inside action</Button>
    </Popover>
    <output aria-label="List event">{event}</output>
  </>
}

function ModalTourReview() {
  const [open, setOpen] = useState(false)
  const [modal, setModal] = useState(false)
  const [showTarget, setShowTarget] = useState(true)
  useEffect(() => {
    const close = () => setModal(false)
    const hide = () => setShowTarget(false)
    window.addEventListener('review-modal-close', close)
    window.addEventListener('review-target-hide', hide)
    return () => {
      window.removeEventListener('review-modal-close', close)
      window.removeEventListener('review-target-hide', hide)
    }
  }, [])
  const item: OnboardingItem = { kind: 'tour', id: 'modal-review', steps: [
    { id: 'page', target: '[data-tour="review-page"]', title: 'Page step', description: 'Open the detail dialog next.', beforeShow: () => setModal(false) },
    {
      id: 'modal', target: '[data-tour="review-modal"]', title: 'Dialog step', description: 'Inspect the detail action.',
      beforeShow: () => { setShowTarget(true); setModal(true) },
    },
  ] }
  return <>
    <Button data-tour="review-page" onClick={() => setOpen(true)}>Start review tour</Button>
    <Dialog open={modal} title="Detail dialog" onClose={() => setModal(false)} scrollLock="css">
      {showTarget && <Button data-tour="review-modal">Detail action</Button>}
    </Dialog>
    <OnboardingTour open={open} item={item} onFinish={() => setOpen(false)} />
  </>
}

const rows = [
  { id: 'a', name: 'AAA', group: 'Fleet', status: 'Ready' },
  { id: 'c', name: 'CCC', group: 'Fleet', status: 'Ready' },
]
const columns: ColumnDef<(typeof rows)[number]>[] = [
  { accessorKey: 'name', header: 'Host' },
  { accessorKey: 'group', header: 'Group', enableSorting: false },
  { accessorKey: 'status', header: 'Status', enableSorting: false },
  {
    id: 'actions', header: 'Actions',
    cell: ({ row }) => row.original.id === 'c' ? <div className="review-actions">
      <Checkbox label="Select CCC" />
      <CopyButton label="Copy CCC" value="CCC" />
      <Button variant="outline">Inspect CCC</Button>
    </div> : null,
  },
]
const stickyRows = Array.from({ length: 60 }, (_, index) => ({
  id: String(index), name: `Host ${index}`, group: 'Fleet', status: 'Ready',
}))

function TableReview() {
  const [actions, setActions] = useState<string[]>([])
  return <>
    <DataTable label="Grouped hosts" rows={rows} columns={columns} getRowId={row => row.id}
      grouping={['group']} defaultSorting={[{ id: 'name', desc: true }]}
      keyboardNavigation onRowClick={row => setActions(current => [...current, row.id])} />
    <output aria-label="Opened hosts">{actions.join(' ')}</output>
    <DataTable label="Sticky hosts" rows={stickyRows} columns={columns.slice(0, 3)} getRowId={row => row.id} sticky />
    <DataTable label="Virtual hosts" rows={stickyRows} columns={columns.slice(0, 3)} getRowId={row => row.id}
      virtual={{ rowHeight: 36, height: 190 }} />
  </>
}

function MeterReview() {
  const [selectedId, setSelected] = useState<string | null>('pending')
  const [zero, setZero] = useState<'one' | 'all'>()
  const segments = [
    { id: 'ready', label: 'Ready', tone: 'success', value: zero === 'all' ? 0 : 4 },
    { id: 'pending', label: 'Pending', tone: 'warning', value: zero ? 0 : 2 },
  ] as const
  return <>
    <Button onClick={() => { setSelected('pending'); setZero('one') }}>Zero selected value</Button>
    <Button onClick={() => { setSelected('pending'); setZero('all') }}>Zero all values</Button>
    <SegmentedMeter segments={segments} showLegend={false} selectedId={selectedId} onSelect={setSelected} />
  </>
}

function SetupReview() {
  const [change, setChange] = useState('')
  return <>
    <output aria-label="Reported language">{change}</output>
    <FirstRunSetupDialog open languages={['ru', 'en']} onLanguageChange={setChange} />
  </>
}

function ReasonEditReview() {
  const [reason, setReason] = useState('Saved')
  const [startedEmpty, setStartedEmpty] = useState(false)
  const [required, setRequired] = useState(false)
  return <>
    <Button onClick={() => { setReason(''); setStartedEmpty(true) }}>Start with an empty reason</Button>
    <Button onClick={() => setRequired(true)}>Require a reason</Button>
    <SaveBar key={String(startedEmpty)} open tone="danger" onSave={() => {}}
      confirm={{ expected: 'node-a' }} reason={{ value: reason, onChange: setReason, collapsible: true, required }} />
  </>
}

function FirstFeedEvents() {
  const toast = useToast()
  const feed = useNotificationFeed()
  return <>
    <Button onClick={() => { toast.show({ title: 'First event' }); feed.clearHistory() }}>Show and clear</Button>
    <Button onClick={() => { toast.show({ title: 'First event' }); feed.markAllRead() }}>Show and mark read</Button>
    <output aria-label="History totals">{feed.entries.length}:{feed.unreadCount}</output>
  </>
}

function FirstFeedReview() {
  const [enabled, setEnabled] = useState(true)
  return <>
    <Button onClick={() => setEnabled(value => !value)}>{enabled ? 'Disable history' : 'Enable history'}</Button>
    <ToastProvider keepHistory={enabled} maxVisible={0}><FirstFeedEvents /></ToastProvider>
  </>
}

export function ReviewFixture({ section }: { section: string }) {
  return <main><h1>Review fixtures</h1>
    {section === 'popover' && <PopoverReview />}
    {section === 'modal' && <ModalTourReview />}
    {section === 'table' && <TableReview />}
    {section === 'meter' && <MeterReview />}
    {section === 'setup' && <SetupReview />}
    {section === 'reasonEdit' && <ReasonEditReview />}
    {section === 'firstFeed' && <FirstFeedReview />}
  </main>
}
