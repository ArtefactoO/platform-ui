import { useRef, useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  AccountMenu, ActionList, ActorChip, Button, Dialog, Drawer, Field, FirstRunSetupDialog,
  Input, KeyValueGrid, MetadataChip, Notice, PageSurfaceHeader, RadioOptionCard, SaveBar,
  Select, StatTile, StatusBadge,
} from '@sintezza/platform-ui-react'
import { ChartCard, type TimeSeriesPoint } from '@sintezza/platform-ui-react/charts'
import { Activity } from '@sintezza/platform-ui-react/icons'
import './showcase.css'

const meta = { title: 'Operator components', parameters: { layout: 'fullscreen' } } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const longActor = 'operator.very-long-name.for-audit-history@example.com'
const options = [{ value: '', label: 'Все' }, { value: 'ready', label: 'Готовые' }]
const series = [{ key: 'processed', label: 'Готово' }, { key: 'failed', label: 'Ошибки' }]
const points: TimeSeriesPoint[] = Array.from({ length: 10 }, (_, index) => ({
  timestamp: new Date(Date.UTC(2026, 11, 30, index + 1)).toISOString(),
  values: index === 9 ? { processed: 0, failed: 0 } : { processed: index + 2, failed: index % 2 },
  incomplete: index === 9,
}))

const themeOptions = { themeStorageKey: 'operator-components-mode', paletteStorageKey: 'operator-components-palette' }

function OperatorConsole() {
  const [notice, setNotice] = useState(true)
  const [result, setResult] = useState('')
  const [filter, setFilter] = useState('')
  const [selectedPoint, setSelectedPoint] = useState('')
  const [panel, setPanel] = useState<'drawer' | 'dialog' | 'setup' | null>(null)
  const [lastFieldUsed, setLastFieldUsed] = useState(false)
  const [radio, setRadio] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const close = () => setPanel(null)

  const form = (prefix: string) => (
    <form className="space-y-3">
      {Array.from({ length: 14 }, (_, index) => (
        <Field key={index} label={`Параметр ${index + 1}`} htmlFor={`${prefix}-parameter-${index}`}><Input /></Field>
      ))}
      <Button type="button" onClick={() => setLastFieldUsed(true)}>Проверить последний параметр</Button>
      <span role="status" className="block">{lastFieldUsed && 'Параметр проверен'}</span>
      <SaveBar open placement="floating" onSave={close} />
    </form>
  )

  return (
    <main className="showcase">
      <PageSurfaceHeader
        title="Журнал операций"
        variant="plain"
        back={{ label: 'Назад', onClick: () => { heading.current?.focus(); setResult('Журнал операций') } }}
        headingRef={heading}
        actions={<AccountMenu user={{ name: 'Оператор' }} language="ru" showTimezone={false} themeOptions={themeOptions} />}
      />
      <section aria-label="Уведомления" className="space-y-2">
        <Notice title="Проверка по расписанию">Следующий запуск в 12:00.</Notice>
        {notice && <Notice tone="success" title="Журнал обновлен" onClose={() => setNotice(false)}>Новые записи доступны.</Notice>}
        <Notice tone="warning" title="Требуется проверка" action={<Button size="sm" variant="outline" onClick={() => setPanel('drawer')}>Открыть настройки</Button>}>
          operation-history-snapshot-with-a-long-unbroken-identifier-for-the-current-period
        </Notice>
        <Notice tone="danger" title="Сбой обработки" />
      </section>
      <KeyValueGrid columns={3} compact items={[
        { id: 'user', label: 'Оператор', value: <ActorChip actor="operator@example.com" /> },
        { id: 'long', label: 'Учетная запись', value: <ActorChip actor={longActor} /> },
        { id: 'system', label: 'Источник', value: <ActorChip actor="agent:import" /> },
        { id: 'empty', label: 'Автор', value: <ActorChip /> },
        { id: 'tags', label: 'Метки', span: 2, value: <span className="flex flex-wrap gap-2"><StatusBadge dot={false} size="sm" tone="info">Slack</StatusBadge><MetadataChip mono={false}>Архив</MetadataChip></span> },
      ]} />
      <div className="showcase-metrics">
        <button type="button" onClick={() => setResult('Завершенные операции')} className="rounded-lg text-left focus-visible:outline-2 focus-visible:outline-focus">
          <StatTile label="Завершено" value={18} tone="ok" interactive iconPosition="start" iconVariant="plain" icon={<Activity />} />
        </button>
        <button type="button" onClick={() => setResult('Операции в очереди')} className="rounded-lg text-left focus-visible:outline-2 focus-visible:outline-focus">
          <StatTile label="В очереди" value={3} tone="warn" interactive layout="inline" iconPosition="start" iconVariant="plain" icon={<Activity />} />
        </button>
      </div>
      <Field label="Статус" htmlFor="operation-filter">
        <Select id="operation-filter" value={filter} onValueChange={setFilter} options={options} className="max-w-full sm:w-auto" />
      </Field>
      <ChartCard label="Обработка операций" points={points} series={series} granularity="hour" height={220}
        summary="none" viewSwitch tableSort="desc" tableShowTotal tableSelectionMode="row"
        onPointSelect={point => setSelectedPoint(point.timestamp)} />
      <output aria-label="Выбранная точка">{selectedPoint}</output>
      <ActionList items={[
        { id: 'dialog', title: 'Редактировать параметры', description: 'Открыть форму операции', onClick: () => setPanel('dialog') },
        { id: 'setup', title: 'Настроить оформление', onClick: () => setPanel('setup') },
      ]} />
      <RadioOptionCard name="source" label={<code>operation-history-snapshot-with-a-long-unbroken-identifier</code>}
        hint="operation-history-snapshot-with-a-long-unbroken-description-for-the-current-period"
        checked={radio} onSelect={() => setRadio(true)} />
      <output aria-label="Действие">{result}</output>
      <Drawer open={panel === 'drawer'} onClose={close} closeDisabled title="Настройки обработки">
        {form('drawer')}
      </Drawer>
      <Dialog open={panel === 'dialog'} onClose={close} title="Параметры операции">
        {form('dialog')}
      </Dialog>
      <FirstRunSetupDialog open={panel === 'setup'} onSkip={close} onComplete={close} language="ru" themeOptions={themeOptions} />
    </main>
  )
}

export const Operations: Story = { render: () => <OperatorConsole /> }

const formSentinel = '__platform_ui_empty__'

function SelectForm({ controlled }: { controlled: boolean }) {
  const [value, setValue] = useState('')
  const [includeAll, setIncludeAll] = useState(true)
  const [events, setEvents] = useState<string[][]>([])
  const [submissions, setSubmissions] = useState<FormDataEntryValue[][]>([])
  return (
    <form
      aria-label={controlled ? 'Управляемый фильтр' : 'Неуправляемый фильтр'}
      className="space-y-2"
      onChange={event => {
        const target = event.nativeEvent.target
        if (!(target instanceof HTMLSelectElement)) return
        const { name, value } = target
        setEvents(current => [...current, [name, value]])
        event.currentTarget.requestSubmit()
      }}
      onSubmit={event => {
        event.preventDefault()
        const values = new FormData(event.currentTarget).getAll('kind')
        setSubmissions(current => [...current, values])
      }}
    >
      <Select
        required
        name="kind"
        aria-label="Статус фильтра"
        placeholder="Выберите статус"
        options={[
          ...(includeAll ? [{ value: '', label: 'Все' }] : []),
          { value: 'ready', label: 'Готовые' },
          { value: formSentinel, label: 'Точное совпадение' },
          { value: formSentinel + 'literal', label: 'Совпадение префикса' },
        ]}
        {...(controlled ? { value, onValueChange: setValue } : { defaultValue: '' })}
      />
      <Button type="button" onClick={() => setIncludeAll(current => !current)}>{includeAll ? 'Убрать «Все»' : 'Добавить «Все»'}</Button>
      <Button type="submit">Отправить</Button>
      <output aria-label="События" className="sr-only">{JSON.stringify(events)}</output>
      <output aria-label="Отправки" className="sr-only">{JSON.stringify(submissions)}</output>
    </form>
  )
}

const focusSeries = [
  { key: 'processed', label: 'Обработано за продолжительный период наблюдения' },
  { key: 'failed', label: 'Ошибки обработки' },
]

function RegressionScenarios() {
  const [selected, setSelected] = useState('')
  return (
    <main className="showcase">
      <SelectForm controlled={false} />
      <SelectForm controlled />
      {(['row', 'cell'] as const).map(mode => (
        <div key={mode} style={{ maxWidth: 360 }}>
          <ChartCard label={mode === 'row' ? 'Выбор строки' : 'Выбор ячейки'} points={points}
            series={focusSeries}
            granularity="hour" height={200} summary="none" view="table" tableSelectionMode={mode}
            onPointSelect={(point, key) => setSelected([point.timestamp, key].filter(Boolean).join(' '))} />
        </div>
      ))}
      <output aria-label="Выбор с клавиатуры">{selected}</output>
      <section aria-label="Узкие плитки" className="showcase-metrics">
        {(['stacked', 'inline'] as const).flatMap(layout =>
          (['badge', 'plain'] as const).flatMap(iconVariant =>
            [123456789012, 123456789012345, '123456789012345'].map((value, index) => (
              <div key={`${layout}-${iconVariant}-${index}`} style={{ width: 260 }}
                data-tile-layout={layout} data-icon-variant={iconVariant}>
                <StatTile
                  label={index === 2 ? 'ДлительностьОбработки'.repeat(4) : 'В очереди'}
                  value={value}
                  unit="шт."
                  layout={layout}
                  iconVariant={iconVariant}
                  iconPosition="start"
                  icon={<Activity />}
                  interactive
                />
              </div>
            )),
          ),
        )}
      </section>
    </main>
  )
}

export const FormAndLayout: Story = { render: () => <RegressionScenarios /> }

const tallHeaderSeries = [
  { key: 'processed', label: 'Количество запросов после повторной отправки за выбранный период' },
  { key: 'failed', label: 'Ошибки обработки' },
]
const shortTablePoints = points.map(point => ({ ...point, values: { processed: 1, failed: 2 } }))

function FormResetAndShortTablesExample() {
  const [defaultValue, setDefaultValue] = useState('a')
  const [cancelReset, setCancelReset] = useState(true)
  const [valueChanges, setValueChanges] = useState<string[]>([])
  const [changes, setChanges] = useState(0)
  const [submitted, setSubmitted] = useState<FormDataEntryValue[]>([])
  const [selected, setSelected] = useState('')

  return (
    <main className="showcase" style={{ maxWidth: 360, padding: 12 }}>
      <form aria-label="Сброс фильтра" className="space-y-2"
        onReset={event => { if (cancelReset) event.preventDefault() }}
        onChange={() => setChanges(count => count + 1)}
        onSubmit={event => {
          event.preventDefault()
          setSubmitted(new FormData(event.currentTarget).getAll('kind'))
        }}>
        <Select name="kind" aria-label="Вариант" required defaultValue={defaultValue}
          onValueChange={next => setValueChanges(previous => [...previous, next])}
          options={[{ value: 'a', label: 'Альфа' }, { value: 'b', label: 'Бета' }]} />
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => setDefaultValue('b')}>Задать Бета по умолчанию</Button>
          <Button type="button" onClick={() => setCancelReset(false)}>Разрешить сброс</Button>
          <Button type="reset">Сбросить</Button>
        </div>
        <output aria-label="Изменения выбора" className="sr-only">{JSON.stringify(valueChanges)}</output>
        <output aria-label="События формы" className="sr-only">{changes}</output>
        <output aria-label="Отправка" className="sr-only">{JSON.stringify(submitted)}</output>
      </form>
      {(['row', 'cell'] as const).map(mode => (
        <ChartCard key={mode} label={mode === 'row' ? 'Выбор строки' : 'Выбор ячейки'} points={shortTablePoints}
          series={tallHeaderSeries} granularity="hour" height={143} summary="none" view="table" tableSelectionMode={mode}
          onPointSelect={(point, key) => setSelected([point.timestamp, key].filter(Boolean).join(' '))} />
      ))}
      <output aria-label="Выбор с клавиатуры">{selected}</output>
    </main>
  )
}

export const FormResetAndShortTables: Story = { render: () => <FormResetAndShortTablesExample /> }
