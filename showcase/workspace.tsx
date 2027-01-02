import { Button, Input, Modal } from '@heroui/react'
import {
  AccountMenu, ActiveOperationsPanel, ApiReference, AppShell, AppSwitcher, DataTable, FilterBar, FirstRunSetupDialog, NotificationBell,
  PageTransition, PlatformProvider, SaveBar, SearchInput, SecretRevealDialog, SegmentedMeter, StageProgress,
  SidebarNav, ToastProvider, useToast, type ColumnDef, type ToastPosition,
} from '@sintezza/platform-ui-react'
import { Activity, Braces, SlidersHorizontal } from '@sintezza/platform-ui-react/icons'
import { useUILanguage } from '@sintezza/platform-ui-react/i18n'
import { useState } from 'react'
import { NativeControls } from './controls'

const copy = {
  ru: {
    operator: 'Демо-оператор', role: 'Оператор',
    apps: ['Очередь операций', 'Редактор настроек', 'Справочник API'],
    sections: ['Задания', 'Настройки', 'API'], navigation: 'Разделы витрины',
    operations: ['Синхронизация каталога', 'Проверка очереди', 'Экспорт журнала'],
    job: 'Задание', state: 'Состояние', active: 'Выполнение',
    launch: 'Запустить задачу', next: 'Следующая фаза', finish: 'Завершить задачу',
    noActive: 'Нет активных операций', queued: 'В очереди',
    stages: ['Подготовка', 'Проверка', 'Ручной разбор', 'Готово'],
    reason: 'Требуется подтверждение оператора',
  },
  en: {
    operator: 'Demo operator', role: 'Operator',
    apps: ['Operations queue', 'Settings editor', 'API reference'],
    sections: ['Jobs', 'Settings', 'API'], navigation: 'Showcase sections',
    operations: ['Catalog sync', 'Queue check', 'Log export'],
    job: 'Job', state: 'Status', active: 'In progress',
    launch: 'Start job', next: 'Next stage', finish: 'Complete job',
    noActive: 'No active operations', queued: 'Queued',
    stages: ['Preparing', 'Checking', 'Manual review', 'Done'],
    reason: 'Operator confirmation required',
  },
  uz: {
    operator: 'Demo operator', role: 'Operator',
    apps: ['Amallar navbati', 'Sozlamalar muharriri', 'API ma’lumotnomasi'],
    sections: ['Vazifalar', 'Sozlamalar', 'API'], navigation: "Namoyish bo'limlari",
    operations: ['Katalogni sinxronlash', 'Navbatni tekshirish', 'Jurnalni eksport qilish'],
    job: 'Vazifa', state: 'Holat', active: 'Bajarilmoqda',
    launch: 'Vazifani boshlash', next: 'Keyingi bosqich', finish: 'Vazifani yakunlash',
    noActive: "Faol amallar yo'q", queued: 'Navbatda',
    stages: ['Tayyorlash', 'Tekshirish', "Qo'lda ko'rib chiqish", 'Tayyor'],
    reason: "Operator tasdig'i kerak",
  },
}
const nav = [
  { id: 'jobs', href: '#jobs', icon: <Activity className="size-4" aria-hidden="true" /> },
  { id: 'settings', href: '#settings', icon: <SlidersHorizontal className="size-4" aria-hidden="true" /> },
  { id: 'api', href: '#api', icon: <Braces className="size-4" aria-hidden="true" /> },
]
const progress = [
  { value: 18, tone: 'neutral' },
  { value: 45, tone: 'info' },
  { value: 76, tone: 'warning' },
  { value: 100, tone: 'success' },
] as const
const jobIds = ['a', 'b', 'c'] as const
const themeOptions = { themeStorageKey: 'platform-ui-theme', paletteStorageKey: 'platform-ui-palette' }

export function Workspace({ mobileNav = false, position }: { mobileNav?: boolean; position?: ToastPosition }) {
  return (
    <PlatformProvider theme={themeOptions}>
      <ToastProvider keepHistory position={position}>
        <WorkspaceContents mobileNav={mobileNav} />
      </ToastProvider>
    </PlatformProvider>
  )
}

function WorkspaceContents({ mobileNav }: { mobileNav: boolean }) {
  const toast = useToast()
  const [dirty, setDirty] = useState(false)
  const [query, setQuery] = useState('')
  const [segment, setSegment] = useState<string | null>(null)
  const [rowName, setRowName] = useState('')
  const [settings, setSettings] = useState(false)
  const [footer, setFooter] = useState(false)
  const [onboarding, setOnboarding] = useState(false)
  const [secret, setSecret] = useState(false)
  const [activeSection, setActiveSection] = useState('jobs')
  const [phase, setPhase] = useState(-1)
  const language = useUILanguage<'ru' | 'en' | 'uz'>()
  const labels = copy[language]
  const navigation = nav.map((item, index) => ({ ...item, label: labels.sections[index], onClick: () => setActiveSection(item.id) }))
  const apps = nav.map((item, index) => ({ ...item, name: labels.apps[index] }))
  const rows = jobIds.map((id, index) => ({
    id, name: labels.operations[index],
    state: id === 'c' && phase < 0 ? labels.queued : labels.stages[3],
    tone: id === 'c' && phase < 0 ? 'warn' : 'ok',
  }))
  const columns: ColumnDef<(typeof rows)[number]>[] = [
    { accessorKey: 'name', header: labels.job },
    { accessorKey: 'state', header: labels.state },
  ]
  const running = phase >= 0 && phase < 3
  const queue = rows.filter(row => !running || row.id !== 'c')
  const visible = queue.filter(row => row.name.toLowerCase().includes(query.trim().toLowerCase()) && (!segment || row.tone === segment))
  const segments = [
    { id: 'ok', value: queue.filter(row => row.tone === 'ok').length, label: labels.stages[3], tone: 'success' },
    { id: 'warn', value: phase < 3 ? 1 : 0, label: running ? labels.active : labels.queued, tone: 'warning' },
  ] as const
  const showToast = () => toast.show({
    title: 'Проверка запущена',
    description: 'Ход операции доступен в уведомлениях.',
    duration: 1800,
    action: { label: 'Ход проверки', keepOpen: true, onAct: () => setRowName('Проверка очереди') },
  })

  return (
    <AppShell
      sidebar={<SidebarNav items={navigation} activeId={activeSection} label={labels.navigation} />}
      navigationLabel={labels.navigation}
      mobileBottomNav={mobileNav ? navigation : undefined}
      mobileBottomNavActiveId={activeSection}
      topbar={<div className="fixture-topbar">
        <AppSwitcher apps={apps} currentAppId={activeSection} variant="header" brandIcon={<Activity />}
          onSelect={app => setActiveSection(app.id)} />
        <NotificationBell />
        <AccountMenu user={{ name: labels.operator, email: 'operator@example.com', role: labels.role }} themeOptions={themeOptions} />
      </div>}
    >
      <div className="fixture-workspace">
        <PageTransition routeKey={activeSection} className="fixture-sections">
          <section id="jobs" tabIndex={-1} aria-labelledby="jobs-title" data-operation-scope="">
            <header className="fixture-heading">
              <div><h1 id="jobs-title">{labels.sections[0]}</h1><p>Демонстрационные данные</p></div>
              <div className="fixture-actions">
                <Button size="sm" variant="outline" onPress={showToast}>Запустить проверку</Button>
                <Button size="sm" isDisabled={running} onPress={() => setPhase(0)}>{labels.launch}</Button>
              </div>
            </header>
            <SegmentedMeter segments={segments} selectedId={segment} onSelect={setSegment} />
            <ActiveOperationsPanel title={labels.active} items={running ? [rows[2]] : []}
              getItemId={row => row.id} emptyMessage={labels.noActive} renderItem={row => (
                <div className="fixture-operation">
                  <div className="fixture-operation-details">
                    <div className="text-sm font-medium">{row.name}</div>
                    <StageProgress label={labels.stages[phase]} {...progress[phase]} reason={phase === 2 ? labels.reason : undefined} />
                  </div>
                  <Button size="sm" variant="outline" onPress={() => setPhase(value => value + 1)}>
                    {phase === 2 ? labels.finish : labels.next}
                  </Button>
                </div>
              )} />
            <div className="fixture-table">
              <FilterBar label="Фильтры заданий" className="justify-between">
                <span className="text-sm text-muted" role="status">{visible.length} / {queue.length}</span>
                <SearchInput collapsible value={query} onChange={setQuery} ariaLabel="Поиск заданий" />
              </FilterBar>
              <DataTable label="Задания очереди" rows={visible} columns={columns} getRowId={row => row.id}
                keyboardNavigation rowChevron onRowClick={row => setRowName(row.name)} onRowSelect={row => setRowName(row.name)} />
              {rowName && <p role="status">Выбрано: {rowName}</p>}
            </div>
          </section>

          <section id="settings" tabIndex={-1} aria-labelledby="settings-title">
            <h2 id="settings-title">{labels.sections[1]}</h2>
            <NativeControls />
            <div className="fixture-actions">
              <Button size="sm" variant="outline" aria-pressed={dirty} data-poke="dirty-toggle" onPress={() => setDirty(value => !value)}>Изменить черновик</Button>
              <Button size="sm" variant="outline" data-poke="modal" onPress={() => { setFooter(false); setSettings(true) }}>Открыть редактор</Button>
              <Button size="sm" variant="outline" onPress={() => setOnboarding(true)}>Первичная настройка</Button>
              <Button size="sm" variant="outline" onPress={() => setSecret(true)}>Тестовый ключ</Button>
            </div>
          </section>

          <section id="api" tabIndex={-1} aria-labelledby="api-title">
            <h2 id="api-title">Справочник API</h2>
            <ApiReference endpoints={[
              { method: 'GET', path: '/api/jobs', summary: 'Список заданий' },
              { method: 'POST', path: '/api/jobs', summary: 'Запустить задание' },
            ]} />
            <Button size="sm" variant="outline" data-poke="last-control" onPress={() => setRowName('Очередь обновлена')}>Обновить очередь</Button>
          </section>

        </PageTransition>
        <SaveBar open={dirty} onSave={() => setDirty(false)} onDiscard={() => setDirty(false)} />
        <Modal.Backdrop isOpen={settings} onOpenChange={setSettings}>
          <Modal.Container placement="center" scroll="inside">
            <Modal.Dialog>
              <Modal.Header><Modal.Heading>Редактор очереди</Modal.Heading></Modal.Header>
              <Modal.Body>
                <Button size="sm" variant="outline" aria-pressed={footer} onPress={() => setFooter(value => !value)}>Показать нижнюю панель</Button>
                <Input aria-label="Лимит заданий" defaultValue="4" />
                <SaveBar open={settings} onSave={() => setSettings(false)} onDiscard={() => setSettings(false)}
                  diff={<pre aria-label="Изменения лимита">{'− 3\n+ 4'}</pre>} counts={{ change: 1 }} />
              </Modal.Body>
              {footer && <Modal.Footer><p>Лимит применяется к новым заданиям.</p></Modal.Footer>}
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
        <FirstRunSetupDialog open={onboarding} themeOptions={themeOptions}
          onComplete={() => setOnboarding(false)} onSkip={() => setOnboarding(false)} />
        <SecretRevealDialog open={secret} onClose={() => setSecret(false)} title="Тестовый ключ"
          value="example-token" warning="Демонстрационное значение" maskedByDefault />
      </div>
    </AppShell>
  )
}
