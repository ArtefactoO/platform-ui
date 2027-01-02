import { Button } from '@heroui/react/button'
import { ActiveOperationsPanel } from '@sintezza/platform-ui-react'
import { useState } from 'react'

const queue = Array.from({ length: 35 }, (_, index) => 'q' + index)
const running = ['a0', 'a1', 'a2', 'a3']
const tallRunning = Array.from({ length: 20 }, (_, index) => 'id' + index)

export function OperationsFocusFixture({ tall = false }: { tall?: boolean }) {
  const [active, setActive] = useState(tall ? tallRunning : running)
  const [removed, setRemoved] = useState<string>()
  const [returned, setReturned] = useState(0)
  const [missing, setMissing] = useState<string[]>([])

  return (
    <main style={{ padding: 16 }}>
      <Button onPress={() => setActive(items => items.includes('q0')
        ? items.filter(id => id !== 'q0')
        : [...items, 'q0'],
      )}>Фоновое обновление</Button>
      <output data-missing-focus="">{missing.join(',')}</output>
      <output data-returned-operation="">{returned}</output>
      <div data-operation-scope="" style={{ height: 240, overflow: 'auto', scrollBehavior: 'smooth' }}>
        <ActiveOperationsPanel title="Выполнение" items={active} getItemId={id => id}
          scrollClassName={tall ? undefined : 'fixture-focus-active-scroll'} onFocusMissing={id => setMissing(ids => [...ids, id])}
          renderItem={id => (
            <Button data-operation-focus="action" size="sm"
              onPress={() => { setActive(items => items.filter(item => item !== id)); setReturned(count => count + 1) }}
              onKeyDown={event => {
                if (event.key === 'Delete') {
                  setRemoved(id)
                  setActive(items => items.filter(item => item !== id))
                }
              }}>Вернуть {id}</Button>
          )} />
        <table className="w-full">
          <thead style={{ position: 'sticky', top: 0, background: 'var(--panel)' }}>
            <tr><th scope="col" style={{ height: 40 }}>Очередь</th></tr>
          </thead>
          <tbody>
            {queue.filter(id => !active.includes(id) && id !== removed).map(id => (
              <tr data-operation-id={id} key={id} tabIndex={-1} style={{ height: 60 }}>
                <td><Button data-operation-focus="action" size="sm"
                  onPress={() => setActive(items => [...items, id])}>Запустить {id}</Button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  )
}
