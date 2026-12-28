import { useId, useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  AboutDialog, ActionPreview, Button, ConfirmDialog, DangerConfirm, DateTimeInput, Dialog, IconButton, OperationProgressBanner,
  PersonalApiKeysDialog, SecretRevealDialog, SelectionChipGroup, StatusBadge,
  type PersonalApiKey, type PersonalApiKeysAdapter,
} from '@sintezza/platform-ui-react'
import { createI18n } from '@sintezza/platform-ui-react/i18n'
import { RefreshCw } from '@sintezza/platform-ui-react/icons'
import './showcase.css'

const { Provider } = createI18n({}, { storageKey: 'operator-primitives-demo-language' })

const meta = {
  title: 'Operator primitives',
  parameters: { layout: 'fullscreen' },
  decorators: [Story => <Provider><Story /></Provider>],
} satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const options = [
  { value: 'ready', label: 'Готово', count: 18 },
  { value: 'waiting', label: 'Ожидает', count: 4 },
  { value: 'error', label: 'Ошибка', count: 2 },
] as const

function DateAndFilters() {
  const id = useId()
  const [date, setDate] = useState('2032-02-28T14:30')
  const [selected, setSelected] = useState<ReadonlySet<typeof options[number]['value']>>(new Set(['ready']))

  return (
    <div className="grid gap-4">
      <div className="space-y-1.5">
        <p className="text-sm font-medium text-text">Статус проверки</p>
        <SelectionChipGroup mode="multiple" accessibleLabel="Статус проверки"
          value={selected} onChange={setSelected} options={options} all />
      </div>
      <div className="grid gap-1.5">
        <label htmlFor={id} className="text-sm font-medium text-text">Начало окна обслуживания</label>
        <DateTimeInput id={id} label="Начало окна обслуживания" value={date} onChange={setDate}
          min="2032-02-20T08:00" max="2032-04-04T20:00" timeZone="Europe/Moscow" timeZoneLabel="Московское время" />
      </div>
    </div>
  )
}

const loadReleases = async () => [
  {
    id: 'notes-1',
    date: '2032-02-28',
    version: '0.7.0',
    ru: ['Результаты проверки доступны в списке операций.', 'Для окна обслуживания можно задать время окончания.'],
    en: ['Review results are available in the operations list.', 'Maintenance windows support an end time.'],
  },
  { id: 'notes-2', date: '2032-02-14', ru: 'Добавлен фильтр по статусу проверки.', en: 'Added a filter for review status.' },
]

type ActiveDialog = 'confirm' | 'secret' | 'about'

function OperatorActions({ initialDialog }: { initialDialog?: ActiveDialog }) {
  const [dialog, setDialog] = useState<ActiveDialog | undefined>(initialDialog)
  const [confirmed, setConfirmed] = useState(false)
  const close = () => setDialog(undefined)
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="danger" onClick={() => { setConfirmed(false); setDialog('confirm') }}>Отозвать доступ</Button>
      <Button variant="outline" onClick={() => setDialog('secret')}>Открыть значение</Button>
      <Button variant="outline" onClick={() => setDialog('about')}>О приложении</Button>
      <ConfirmDialog
        open={dialog === 'confirm'} onClose={close} onConfirm={close}
        title="Отозвать доступ?" confirmLabel="Отозвать доступ" tone="danger" confirmDisabled={!confirmed}
        description="Действие затронет учетную запись службы сборки."
        preview={<ActionPreview tone="danger" detail="Действующий ключ будет отозван."
          impact="Новые запросы с этим ключом перестанут проходить." />}
      >
        <DangerConfirm title="Подтверждение отзыва" label="Я понимаю, что доступ будет отозван"
          checked={confirmed} onCheckedChange={setConfirmed} />
      </ConfirmDialog>
      <SecretRevealDialog
        open={dialog === 'secret'} onClose={close} title="Демонстрационное значение"
        value="example-value-for-storybook" maskedByDefault
        meta={<StatusBadge tone="info">Пример</StatusBadge>}
        warning="Скопируйте значение перед закрытием окна."
      />
      <AboutDialog
        open={dialog === 'about'} onClose={close} appName="Консоль операций" version="0.7.0"
        buildSha="a89c4ef0b12150c0836a6f53eaccfce0d4f559dc" commitUrlPrefix="https://example.com/commit/"
        loadEntries={loadReleases}
      />
    </div>
  )
}

function Progress() {
  const [shown, show] = useState(true)
  const [status, setStatus] = useState<'running' | 'success'>('running')
  const [startedAt] = useState(() => Date.now() - 42_000)
  const [details, setDetails] = useState(false)
  if (!shown) return <Button variant="outline" onClick={() => show(true)}>Показать ход операции</Button>
  return (
    <OperationProgressBanner
      status={status} label="Проверка соединений" startedAt={startedAt}
      onClose={() => show(false)} onOpenDetails={() => setDetails(!details)}
      details={details && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>Проверено 18 из 24 соединений.</span>
          {status === 'running' && <Button size="sm" onClick={() => setStatus('success')}>Завершить проверку</Button>}
        </div>
      )}
    />
  )
}

function Surface({ children }: { children: React.ReactNode }) {
  return (
    <main className="showcase operator-showcase text-text">
      {children}
    </main>
  )
}

export const DateTimeAndChips: Story = {
  render: () => <Surface><DateAndFilters /></Surface>,
}

export const Confirm: Story = {
  render: () => <Surface><OperatorActions initialDialog="confirm" /></Surface>,
}

export const Secret: Story = {
  render: () => <Surface><OperatorActions initialDialog="secret" /></Surface>,
}

export const BannerAndAbout: Story = {
  render: () => <Surface><Progress /><OperatorActions /></Surface>,
}

export const Showcase: Story = {
  render: () => <Surface><Progress /><DateAndFilters /><OperatorActions /></Surface>,
}

function ApiKeysExample() {
  const [open, setOpen] = useState(false)
  const [adapter] = useState<PersonalApiKeysAdapter>(() => {
    const day = 86_400_000
    let nextId = 1
    let keys: PersonalApiKey[] = [{
      id: 'reports', name: 'Reports', role: 'reader', createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 30 * day).toISOString(), prefix: 'example_', lastUsedAt: null,
    }]
    const secret = 'example-key-value'
    return {
      list: async () => ({ keys, ownerId: 'demo', maxExpiresAt: new Date(Date.now() + 365 * day).toISOString() }),
      create: async (_owner, input) => {
        keys = [...keys, { ...input, id: String(nextId++), createdAt: new Date().toISOString() }]
        return { secret }
      },
      rotate: async () => ({ secret }),
      revoke: async (_owner, id) => {
        keys = keys.map(key => key.id === id ? { ...key, revokedAt: new Date().toISOString() } : key)
      },
      purge: async (_owner, id) => { keys = keys.filter(key => key.id !== id) },
    }
  })
  return <>
    <Button onClick={() => setOpen(true)}>Личные API-ключи</Button>
    <PersonalApiKeysDialog open={open} onClose={() => setOpen(false)} ownerId="demo" adapter={adapter}
      roles={[{ value: 'reader', label: 'Чтение' }, { value: 'writer', label: 'Чтение и запись' }]} revalidateOnFocus />
  </>
}

export const PersonalKeys: Story = {
  render: () => <Surface><ApiKeysExample /></Surface>,
}

function HeaderActionsPreview() {
  const [open, setOpen] = useState(true)
  const [refreshed, setRefreshed] = useState(false)

  return (
    <main className="min-h-dvh bg-bg p-4 text-text">
      <Button onClick={() => setOpen(true)}>Открыть журнал</Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Журнал последних операций по расписанию"
        headerActions={<IconButton label="Обновить журнал" icon={<RefreshCw aria-hidden="true" />} onClick={() => setRefreshed(true)} />}
      >
        <p role="status">{refreshed ? 'Журнал обновлен.' : 'Нет новых событий.'}</p>
      </Dialog>
    </main>
  )
}

export const DialogHeaderActions: Story = { render: () => <HeaderActionsPreview /> }

export const DialogLongTitle: Story = {
  render: () => (
    <main>
      <Dialog open onClose={() => {}} title="Review scheduled infrastructure changes during the upcoming maintenance window">
        Проверьте перечень изменений перед началом работ.
      </Dialog>
    </main>
  ),
}
