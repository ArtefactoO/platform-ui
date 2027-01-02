import { Button } from '@heroui/react/button'
import { ActiveOperationsPanel, StageProgress } from '@sintezza/platform-ui-react'
import { PageTransition } from '@sintezza/platform-ui-react/motion'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'

const meta = { title: 'Платформа/Операции' } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

export const Stage: Story = {
  name: 'StageProgress',
  render: () => (
    <StageProgress className="max-w-md" label="Ручной разбор" reason="Требуется подтверждение оператора"
      value={76} tone="warning" />
  ),
}

function OperationsDemo() {
  const [active, setActive] = useState(false)
  const item = { id: 'catalog', label: 'Синхронизация каталога' }
  return (
    <div data-operation-scope="" className="grid max-w-md gap-3">
      <ActiveOperationsPanel title="Выполнение" items={active ? [item] : []} emptyMessage="Нет активных операций"
        getItemId={operation => operation.id} renderItem={operation => (
          <>
            <StageProgress label={operation.label} reason="Подготовка" tone="info" />
            <Button className="mt-2" size="sm" data-operation-focus="action" onPress={() => setActive(false)}>Вернуть в очередь</Button>
          </>
        )} />
      {!active && (
        <div data-operation-id={item.id}>
          <Button size="sm" data-operation-focus="action" onPress={() => setActive(true)}>Запустить синхронизацию</Button>
        </div>
      )}
    </div>
  )
}

export const Operations: Story = { name: 'ActiveOperationsPanel', render: () => <OperationsDemo /> }

function PageDemo() {
  const [route, setRoute] = useState('queue')
  return (
    <div className="grid max-w-md gap-3">
      <div className="flex gap-2">
        <Button size="sm" aria-pressed={route === 'queue'} onPress={() => setRoute('queue')}>Очередь</Button>
        <Button size="sm" aria-pressed={route === 'history'} onPress={() => setRoute('history')}>История</Button>
      </div>
      <PageTransition routeKey={route}>
        <p>{route === 'queue' ? 'Готовятся два задания' : 'Завершена синхронизация каталога'}</p>
      </PageTransition>
    </div>
  )
}

export const Page: Story = { name: 'PageTransition', render: () => <PageDemo /> }
