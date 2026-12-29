import { useState } from 'react'
import {
  AccountMenu, AppShell, Button, DataTable, Dialog, Drawer, OnboardingProvider, SearchInput,
  SidebarBrand, SidebarNav, StatusBadge, type ColumnDef, type OnboardingItem,
} from '@sintezza/platform-ui-react'
import { initTheme } from '@sintezza/platform-ui-react/theme'
import { createI18n } from '@sintezza/platform-ui-react/i18n'
import { List, SlidersHorizontal } from '@sintezza/platform-ui-react/icons'

const customPalettes = [
  { id: 'copper', label: 'Copper', accent: '#ba7548', tintSurfaces: true },
  { id: 'graphite', label: 'Graphite', accent: '#687583' },
]
const keys = { themeStorageKey: 'tour-theme', paletteStorageKey: 'tour-palette', customPalettes }
const { Provider } = createI18n({}, { storageKey: 'tour-language', defaultLanguage: 'ru' })
const items: readonly OnboardingItem[] = [{
  id: 'welcome',
  kind: 'tour',
  steps: [
    { id: 'find', target: '[data-tour="find"] input', title: 'Найдите нужную задачу',
      description: 'Введите название или номер. Поиск обновляет список задач по мере ввода.', placement: 'bottom' },
    { id: 'status', target: '[data-tour="status"]', title: 'Оставьте нужные статусы',
      description: 'Отфильтруйте список по статусу, чтобы видеть только задачи, с которыми работаете.', placement: 'bottom' },
    { id: 'row', target: '[data-tour="task"]', title: 'Откройте задачу',
      description: 'Нажмите на название, чтобы посмотреть описание и историю изменений.', placement: 'top' },
  ],
}]

const rows = [
  { id: '128', title: 'Проверить выгрузку', status: 'В работе' },
  { id: '126', title: 'Сверить список изменений', status: 'Открыта' },
  { id: '125', title: 'Подготовить отчет', status: 'Готова' },
]
const columns: ColumnDef<(typeof rows)[number]>[] = [
  { accessorKey: 'title', header: 'Задача', cell: ({ row }) => <a href={`#task-${row.id}`}
    data-tour={row.id === '128' ? 'task' : undefined}>{row.original.title}</a> },
  { accessorKey: 'status', header: 'Статус', cell: ({ row }) => <StatusBadge tone={row.id === '125' ? 'success' : 'neutral'}>{row.original.status}</StatusBadge> },
]

export function initializeTourDesign(palette: string, mode: string) {
  localStorage.setItem(keys.themeStorageKey, mode)
  initTheme({ ...keys, defaultPalette: palette })
}

interface FixtureProps {
  palette: string
  handoff?: string | null
}

function Surface({ palette, handoff }: FixtureProps) {
  const [query, setQuery] = useState('')
  const [openOnly, setOpenOnly] = useState(false)
  const [preparing, setPreparing] = useState(false)
  const [prepared, setPrepared] = useState(false)
  const [backgroundActions, setBackgroundActions] = useState(0)
  const activateBackground = () => setBackgroundActions(count => count + 1)
  const NestedSurface = handoff === 'drawer' ? Drawer : Dialog
  const nested = handoff === 'drawer' || handoff === 'dialog'
  const tourItems: readonly OnboardingItem[] = handoff ? [{
    ...items[0],
    steps: [{
      ...items[0].steps[0],
      target: nested ? '[data-handoff-target]' : handoff === 'unavailable' ? '[data-missing-target]' : items[0].steps[0].target,
      beforeShow: async () => {
        const released = new Promise<void>(resolve => window.addEventListener('tour-handoff-release', () => resolve(), { once: true }))
        setPreparing(true)
        await Promise.all([released, new Promise(resolve => window.setTimeout(resolve, 550))])
        if (nested) setPrepared(true)
      },
    }],
  }] : items
  const themeOptions = { ...keys, defaultPalette: palette }
  const search = query.trim().toLowerCase()
  const visible = rows.filter(task => (task.id.includes(search) || task.title.toLowerCase().includes(search)) &&
    (!openOnly || task.status === 'Открыта'))
  return (
    <OnboardingProvider appId="tour-preview" items={tourItems} setup={{ themeOptions }}>
      <div className="tour-preview">
        <AppShell
          sidebarHeader={<SidebarBrand title="Рабочее пространство" />}
          sidebar={<SidebarNav items={[{ id: 'tasks', label: 'Задачи', href: '#tasks', icon: <List /> }]} activeId="tasks" />}
          topbar={<AccountMenu user={{ name: 'Оператор' }} themeOptions={themeOptions} />}
        >
          <h1 id="tasks">Задачи</h1>
          {handoff && <div>
            <button type="button" data-handoff-probe="pointer" onClick={activateBackground}>Действие указателем</button>
            <button type="button" onClick={activateBackground}>Действие клавиатурой</button>
            <output data-handoff-count data-preparing={preparing}>{backgroundActions}</output>
          </div>}
          {nested && <NestedSurface open={prepared} onClose={() => setPrepared(false)} title="Проверка задачи">
            <Button data-handoff-target>Параметры задачи</Button>
          </NestedSurface>}
          <div className="tour-preview-controls">
            <div data-tour="find"><SearchInput ariaLabel="Поиск задач" placeholder="Название или номер" value={query} onChange={setQuery} /></div>
            <Button data-tour="status" variant="outline" aria-pressed={openOnly} onClick={() => setOpenOnly(!openOnly)}>
              <SlidersHorizontal aria-hidden="true" size={16} /> Статусы
            </Button>
          </div>
          <DataTable label="Список задач" rows={visible} columns={columns} getRowId={row => row.id} />
        </AppShell>
      </div>
    </OnboardingProvider>
  )
}

export function TourDesignFixture(props: FixtureProps) {
  return <Provider><Surface {...props} /></Provider>
}
