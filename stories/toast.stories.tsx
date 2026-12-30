import type { Meta, StoryObj } from '@storybook/react-vite'
import { StrictMode, useEffect, useState, type CSSProperties } from 'react'
import { AppShell, Button, ConfirmDialog, Dialog, Drawer, SaveBar, ToastProvider, useToast } from '@sintezza/platform-ui-react'

const meta = {
  title: 'Feedback/Toast',
  parameters: { layout: 'fullscreen' },
} satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const demoShell: CSSProperties = { minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: '1rem' }
const demoControls = 'flex flex-wrap items-center justify-center gap-2'

function LiveOperationDemo() {
  const toast = useToast()
  const [startedAt, setStartedAt] = useState<number>()

  useEffect(() => {
    if (startedAt === undefined) return
    const id = 'export'
    const title = 'Экспорт данных'
    toast.show({ id, title, loading: true, startedAt, description: 'Готовим файл' })
    const timer = window.setInterval(() => {
      const elapsed = Date.now() - startedAt
      if (elapsed < 8_000) {
        const value = Math.min(99, Math.floor(elapsed / 80))
        toast.show({ id, title, loading: true, startedAt, progress: { value, label: `Обработано ${value}%` } })
      } else {
        toast.show({ id, title: 'Экспорт завершен', tone: 'success', description: 'Файл готов к скачиванию' })
        setStartedAt(undefined)
      }
    }, 1_000)
    return () => window.clearInterval(timer)
  }, [startedAt, toast])

  return <Button disabled={startedAt !== undefined} onClick={() => setStartedAt(Date.now())}>Начать экспорт</Button>
}

export const LiveOperation: Story = {
  render: () => <ToastProvider><main className="bg-bg text-text" style={demoShell}><LiveOperationDemo /></main></ToastProvider>,
}

function InlineActionsDemo() {
  const toast = useToast()
  const [opened, setOpened] = useState(false)
  const showActions = () => {
    setOpened(false)
    for (const variant of ['outline', 'ghost'] as const) {
      toast.show({
        id: variant,
        title: variant === 'outline' ? 'Отчет готов' : 'Журнал обновлен',
        description: 'Результаты доступны для просмотра',
        duration: null,
        action: { label: 'Открыть', variant, onAct: () => setOpened(true) },
      })
    }
  }
  return <div className={demoControls}>
    <Button onClick={showActions}>Показать уведомления</Button>
    {opened && <p role="status">Результаты открыты</p>}
  </div>
}

export const InlineActions: Story = {
  render: () => <ToastProvider><main className="bg-bg text-text" style={demoShell}><InlineActionsDemo /></main></ToastProvider>,
}

function UndoDemo() {
  const toast = useToast()
  const [connected, setConnected] = useState(true)
  const [journalOpen, setJournalOpen] = useState(false)
  const [entries, setEntries] = useState<string[]>([])

  function disconnect() {
    setConnected(false)
    setEntries(current => [...current, 'Подключение отключено'])
    toast.show({
      title: 'Подключение отключено',
      action: {
        label: 'Вернуть',
        onAct: () => {
          setConnected(true)
          setEntries(current => [...current, 'Подключение восстановлено'])
        },
      },
      actions: [{ label: 'Открыть журнал', variant: 'ghost', keepOpen: true, onAct: () => setJournalOpen(true) }],
    })
  }

  return (
    <div className="space-y-3">
      <div className={demoControls}>
        <Button onClick={disconnect} disabled={!connected}>Отключить</Button>
        <span role="status">{connected ? 'Подключение активно' : 'Подключение отключено'}</span>
      </div>
      {journalOpen && <div className="rounded-md border border-line bg-panel p-3">
        <h2 className="font-semibold">Журнал действий</h2>
        <ul className="list-disc text-sm text-muted" style={{ listStylePosition: 'inside' }}>{entries.map((entry, index) => <li key={index}>{entry}</li>)}</ul>
      </div>}
    </div>
  )
}

export const UndoWithJournal: Story = {
  render: () => <ToastProvider><main className="bg-bg text-text" style={demoShell}><UndoDemo /></main></ToastProvider>,
}

function BulkOperationDemo() {
  const toast = useToast()
  return (
    <Button onClick={() => toast.show({
      id: 'bulk',
      title: 'Обновление подключений',
      description: '12 записей в демонстрационной задаче',
      tone: 'warning',
      loading: true,
      startedAt: Date.now(),
      progress: { label: 'Ход обновления', segments: [
        { id: 'complete', label: 'Готово', value: 7, tone: 'success' },
        { id: 'running', label: 'В работе', value: 3, tone: 'info' },
        { id: 'failed', label: 'Ошибки', value: 2, tone: 'danger' },
      ] },
      detailsLabel: 'Показать ошибки',
      details: <ul className="list-disc space-y-1 pl-4">
        <li>Запись 08. Укажите адрес подключения.</li>
        <li>Запись 09. Проверьте права на изменение.</li>
      </ul>,
    })}>Показать массовую операцию</Button>
  )
}

export const BulkOperation: Story = {
  render: () => <ToastProvider><main className="bg-bg text-text" style={demoShell}><BulkOperationDemo /></main></ToastProvider>,
}

function PositionDemo({ overflow = false }: { overflow?: boolean }) {
  const [position, setPosition] = useState<'top-right' | 'bottom-right'>('top-right')
  const [savingBarOpen, setSavingBarOpen] = useState(true)
  const style = { '--ui-toast-bottom': savingBarOpen ? 'calc(6rem + env(safe-area-inset-bottom))' : undefined } as CSSProperties

  return (
    <div style={style}>
      <ToastProvider position={position}>
        <AppShell topbar={<span className="font-semibold">Настройки подключения</span>}>
          <div style={{ ...demoShell, minHeight: overflow ? '36dvh' : '70dvh' }}>
            <div className={demoControls}>
              <Button variant={position === 'top-right' ? 'primary' : 'outline'} aria-pressed={position === 'top-right'} onClick={() => setPosition('top-right')}>Под шапкой</Button>
              <Button variant={position === 'bottom-right' ? 'primary' : 'outline'} aria-pressed={position === 'bottom-right'} onClick={() => setPosition('bottom-right')}>Над плашкой</Button>
              <PositionTrigger overflow={overflow} />
            </div>
          </div>
          <SaveBar open={savingBarOpen} message="Есть изменения" onSave={() => setSavingBarOpen(false)} onDiscard={() => setSavingBarOpen(false)} />
        </AppShell>
      </ToastProvider>
    </div>
  )
}

function PositionTrigger({ overflow }: { overflow: boolean }) {
  const toast = useToast()
  return <Button variant="outline" onClick={() => {
    if (overflow) {
      toast.show({ id: 'draft', title: 'Черновик', description: 'Изменения готовы к сохранению', duration: null })
      toast.show({
        id: 'bulk-overflow',
        title: 'Обновление подключений',
        description: '100 ошибок в демонстрационной задаче',
        tone: 'warning',
        duration: null,
        detailsLabel: 'Показать ошибки',
        details: <ol className="space-y-1">
          {Array.from({ length: 100 }, (_, index) => (
            <li key={index}>Запись {index + 1}. Проверьте права на изменение.</li>
          ))}
        </ol>,
      })
      return
    }
    toast.show({ id: 'check', title: 'Проверка подключения', description: 'Ответ получен', tone: 'success' })
    toast.show({ id: 'draft', title: 'Черновик', description: 'Изменения готовы к сохранению' })
  }}>Показать уведомления</Button>
}

export const StackPosition: Story = { render: () => <PositionDemo /> }

export const OverflowDetails: Story = { render: () => <PositionDemo overflow /> }

function ToastOverModalDemo() {
  const toast = useToast()
  const [modal, setModal] = useState<'dialog' | 'drawer' | null>(null)
  const [actions, setActions] = useState(0)
  const [dismissals, setDismissals] = useState(0)
  const notify = (title: string) => toast.show({
    title, duration: null,
    action: { label: 'Применить', onAct: () => setActions(count => count + 1), keepOpen: true },
    onDismiss: () => setDismissals(count => count + 1),
  })
  const trigger = <Button onClick={() => notify('Уведомление из окна')}>Создать уведомление</Button>
  const counts = <p>Действий: {actions}. Закрытий: {dismissals}.</p>
  return (
    <div className={demoControls}>
      <Button variant="outline" onClick={() => notify('Уведомление до открытия')}>Показать уведомление</Button>
      <Button onClick={() => setModal('dialog')}>Открыть диалог</Button>
      <Button onClick={() => setModal('drawer')}>Открыть панель</Button>
      <Dialog open={modal === 'dialog'} onClose={() => setModal(null)} title="Настройки отчета" height="viewport" footer={trigger}>
        {counts}
      </Dialog>
      <Drawer open={modal === 'drawer'} onClose={() => setModal(null)} title="Настройки отчета" footer={trigger}>
        {counts}
      </Drawer>
    </div>
  )
}

export const OverModal: Story = {
  render: () => <ToastProvider><main className="bg-bg text-text" style={demoShell}><ToastOverModalDemo /></main></ToastProvider>,
}

function ToastOpenerDemo() {
  const toast = useToast()
  const [modal, setModal] = useState<'dialog' | 'drawer' | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [pageActions, setPageActions] = useState(0)
  const showActions = () => toast.show({
    id: 'report-settings',
    title: 'Отчет готов',
    duration: null,
    actions: [
      { label: 'Диалог из уведомления', keepOpen: true, onAct: () => setModal('dialog') },
      { label: 'Панель из уведомления', keepOpen: true, onAct: () => setModal('drawer') },
      { label: 'Подтверждение из уведомления', keepOpen: true, onAct: () => setConfirm(true) },
    ],
  })
  const body = <Button onClick={() => toast.dismiss('report-settings')}>Убрать исходное уведомление</Button>
  return (
    <div className={demoControls}>
      <Button onClick={showActions}>Показать действия</Button>
      <Button onClick={() => setPageActions(count => count + 1)}>Действий на странице: {pageActions}</Button>
      <Button onClick={() => setModal('dialog')}>Открыть настройки</Button>
      <Dialog open={modal === 'dialog'} onClose={() => setModal(null)} title="Настройки отчета" height="viewport">
        {body}
        <Button onClick={() => setModal('drawer')}>Перейти к параметрам</Button>
      </Dialog>
      <Drawer open={modal === 'drawer'} onClose={() => setModal(null)} title="Параметры отчета">
        {body}
      </Drawer>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={() => setConfirm(false)}
        title="Удалить отчет?" confirmLabel="Удалить" tone="danger">
        {body}
      </ConfirmDialog>
    </div>
  )
}

export const ModalOpener: Story = {
  render: () => <StrictMode><ToastProvider><main className="bg-bg text-text" style={demoShell}><ToastOpenerDemo /></main></ToastProvider></StrictMode>,
}
