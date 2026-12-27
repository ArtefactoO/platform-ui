import type { Meta, StoryObj } from '@storybook/react-vite'
import { useEffect, useState } from 'react'
import { AppShell, Button, Card, Dialog, DiffBlock, Field, Input, SaveBar, SaveBarGroup, SidebarBrand, SidebarNav } from '@artefactoo/platform-ui-react'
import type { DiffLine } from '@artefactoo/platform-ui-react'
import './showcase.css'

type ConfigField = { key: string; label: string; saved: string; draft?: string }

const routing: ConfigField[] = [
  { key: 'timeout', label: 'Таймаут, с', saved: '15', draft: '30' },
  { key: 'retries', label: 'Повторные попытки', saved: '', draft: '3' },
  { key: 'health_check', label: 'Путь проверки', saved: '', draft: '/ready' },
  { key: 'legacy_route', label: 'Прежний маршрут', saved: '/v1', draft: '' },
]
const notification: ConfigField[] = [
  { key: 'recipient', label: 'Канал получателя', saved: 'operations' },
]

function ConfigForm({ id, title, fields, status }: { id: string; title: string; fields: ConfigField[]; status?: string }) {
  const [saved, setSaved] = useState(() => fields.map(field => field.saved))
  const [draft, setDraft] = useState(() => fields.map(field => field.draft ?? field.saved))
  const counts = { add: 0, change: 0, remove: 0 }
  const lines: DiffLine[] = []

  fields.forEach(({ key }, index) => {
    const previous = saved[index]
    const next = draft[index]
    if (previous === next) return

    if (previous && next) counts.change += 1
    else if (next) counts.add += 1
    else counts.remove += 1

    if (previous) lines.push({ type: 'remove', content: `${key}: ${previous}` })
    if (next) lines.push({ type: 'add', content: `${key}: ${next}` })
  })

  return (
    <section id={id} aria-label={title}>
      <Card title={title} padded>
        <form className="template-form" onSubmit={event => event.preventDefault()}>
          {fields.map((field, index) => (
            <Field label={field.label} key={field.key}>
              <Input value={draft[index]} onChange={event => {
                const value = event.currentTarget.value
                setDraft(current => current.map((item, position) => position === index ? value : item))
              }} />
            </Field>
          ))}
          <SaveBar
            open={lines.length > 0}
            counts={counts}
            diff={<DiffBlock lines={lines} title={`${id}.yaml`} />}
            status={status}
            hotkey
            onSave={() => setSaved(draft)}
            onDiscard={() => setDraft(saved)}
          />
        </form>
      </Card>
    </section>
  )
}

const meta = {
  title: 'Forms/SaveBar',
  parameters: { layout: 'fullscreen' },
  render: ({ showStatus }) => (
    <AppShell
      mobileBrand="Настройки"
      sidebarHeader={<SidebarBrand title="Настройки" />}
      sidebar={<SidebarNav activeId="routing" items={[
        { id: 'routing', label: 'Маршрутизация', href: '#routing' },
        { id: 'notifications', label: 'Уведомления', href: '#notifications' },
      ]} />}
    >
      <div className="showcase">
        <header className="showcase-header"><h1>Конфигурация сервиса</h1></header>
        <SaveBarGroup>
          <ConfigForm id="routing" title="Маршрутизация" fields={routing} status={showStatus ? 'Нужен перезапуск' : undefined} />
          <ConfigForm id="notifications" title="Уведомления" fields={notification} />
        </SaveBarGroup>
      </div>
    </AppShell>
  ),
} satisfies Meta<{ showStatus?: boolean }>

export default meta

export const InAppShell: StoryObj<typeof meta> = {}

export const WithStatusAndDiff: StoryObj<typeof meta> = {
  args: { showStatus: true },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole('button', { name: /Что изменится/ }))
  },
}

function ReasonForm({ required = false }: { required?: boolean }) {
  const [saved, setSaved] = useState('15')
  const [draft, setDraft] = useState('30')
  const [reason, setReason] = useState('')
  const [cooldown, setCooldown] = useState(false)

  useEffect(() => {
    if (!cooldown) return
    const timer = window.setTimeout(() => setCooldown(false), 5000)
    return () => window.clearTimeout(timer)
  }, [cooldown])

  return (
    <main className="showcase">
      <header className="showcase-header"><h1>Параметры запроса</h1></header>
      <Card title="Таймаут" padded>
        <form className="template-form" onSubmit={event => event.preventDefault()}>
          <Field label="Таймаут, с">
            <Input value={draft} onChange={event => setDraft(event.currentTarget.value)} />
          </Field>
          <p role="status" className="text-sm text-muted">Сохранено: {saved} с</p>
          <SaveBar
            open={draft !== saved}
            hotkey
            saveDisabled={cooldown}
            status={cooldown ? 'Повторное сохранение доступно через несколько секунд' : undefined}
            reason={{
              value: reason,
              onChange: setReason,
              required,
              hint: required ? 'Укажите, зачем изменили таймаут.' : undefined,
              label: required ? undefined : 'Комментарий',
              placeholder: required ? undefined : 'Комментарий (необязательно)',
              maxLength: 160,
            }}
            onSave={() => {
              setSaved(draft)
              setReason('')
              if (required) setCooldown(true)
            }}
            onDiscard={() => {
              setDraft(saved)
              setReason('')
            }}
          />
        </form>
      </Card>
    </main>
  )
}

function DangerReasonDialog() {
  const [open, setOpen] = useState(true)
  const [removed, setRemoved] = useState(false)
  const [reason, setReason] = useState('')

  const close = () => {
    setOpen(false)
    setReason('')
  }

  return (
    <main className="showcase">
      <header className="showcase-header"><h1>Правила обработки</h1></header>
      {removed ? <p role="status">Правило удалено</p> : (
        <Button onClick={() => setOpen(true)}>Открыть удаление</Button>
      )}
      <Dialog open={open} onClose={close} title="Удалить правило"
        description="После удаления правило перестанет применяться к новым запросам." descriptionVisible>
        <p className="text-sm text-text">Правило «Повтор запросов»</p>
        <SaveBar open tone="danger" message="Удаление правила" saveLabel="Удалить" discardLabel="Отмена"
          reason={{ value: reason, onChange: setReason, required: true, hint: 'Укажите, почему правило больше не нужно.' }}
          onDiscard={close} onSave={() => {
            setRemoved(true)
            close()
          }} />
      </Dialog>
    </main>
  )
}

export const RequiredReason: StoryObj<typeof meta> = { render: () => <ReasonForm required /> }

export const OptionalComment: StoryObj<typeof meta> = { render: () => <ReasonForm /> }

export const DangerWithReason: StoryObj<typeof meta> = { render: () => <DangerReasonDialog /> }
