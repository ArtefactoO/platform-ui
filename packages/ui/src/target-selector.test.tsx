import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { TargetSelector, type TargetSelectorItem } from './target-selector'
import { Dialog } from './dialog'
import { Drawer } from './drawer'

const items: TargetSelectorItem[] = [
  { id: 'b', name: 'Beta', status: 'ready', environment: 'East' },
  { id: 'd', name: 'Delta', status: 'unknown' },
  { id: 'c', name: 'Charlie', status: 'danger', environment: 'West' },
  { id: 'a', name: 'Alpha', status: 'failed', environment: 'West' },
  { id: 'w', name: 'Wait', status: 'warning' },
]

function Fixture({ targets = items, sortByStatus }: { targets?: TargetSelectorItem[]; sortByStatus?: boolean }) {
  const [selectedId, setSelectedId] = useState('b')
  return <TargetSelector items={targets} selectedId={selectedId} onSelect={setSelectedId} sortByStatus={sortByStatus}>
    <p>Current: {selectedId}</p>
  </TargetSelector>
}

function mockResize() {
  let resize: ResizeObserverCallback
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: ResizeObserverCallback) { resize = callback }
    observe() {}
    disconnect() {}
  })
  return (width: number) => act(() => resize([{ contentRect: { width } } as ResizeObserverEntry], {} as ResizeObserver))
}

afterEach(() => vi.unstubAllGlobals())

it('orders cards by severity and name and preserves selection across modes and updates', () => {
  const resize = mockResize()
  const { rerender } = render(<Fixture />)
  const names = () => within(screen.getByRole('group', { name: 'Цели' }))
    .getAllByRole('button', { pressed: false }).map(button => button.firstElementChild?.textContent)
  resize(1000)
  expect(names()).toEqual(['Alpha', 'Charlie', 'Wait', 'Delta'])
  expect(screen.getByRole('button', { name: /Beta/, pressed: true })).toBeVisible()
  expect(screen.queryByRole('textbox')).toBeNull()

  resize(560)
  expect(screen.getByRole('textbox', { name: 'Поиск по целям' })).toBeVisible()
  expect(screen.getByRole('button', { name: /Beta/, pressed: true })).toBeVisible()
  rerender(<Fixture targets={items.slice().reverse()} sortByStatus={false} />)
  resize(1000)
  expect(names()).toEqual(['Wait', 'Alpha', 'Charlie', 'Delta'])
  expect(screen.getByText('Current: b')).toBeVisible()
})

it('filters by problem, environment and text and moves selection with arrow keys in the rail', () => {
  const resize = mockResize()
  render(<Fixture />)
  resize(320)
  fireEvent.click(screen.getByRole('radio', { name: 'Проблемы (3)' }))
  expect(screen.getByRole('status')).toHaveTextContent('Показано 3 из 5')
  fireEvent.click(screen.getByRole('radio', { name: 'West' }))
  expect(screen.getByRole('status')).toHaveTextContent('Показано 2 из 5')
  const alpha = screen.getByRole('button', { name: /Alpha/ })
  fireEvent.click(alpha)
  alpha.focus()
  fireEvent.keyDown(alpha, { key: 'ArrowDown', code: 'ArrowDown' })
  const charlie = screen.getByRole('button', { name: /Charlie/, pressed: true })
  expect(charlie).toHaveFocus()
  fireEvent.keyDown(charlie, { key: 'ArrowUp', code: 'ArrowUp' })
  expect(alpha).toHaveAttribute('aria-pressed', 'true')
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'absent' } })
  expect(screen.getByRole('status')).toHaveTextContent('Цели не найдены')
  expect(screen.getByText('Current: a')).toBeVisible()
})

it('restores focus on the same target across view changes and leaves outside focus in place', () => {
  const resize = mockResize()
  const tree = (targets: TargetSelectorItem[]) => <><Fixture targets={targets} /><input aria-label="Outside" /></>
  const { rerender } = render(tree(items))
  const beta = () => screen.getByRole('button', { name: /Beta/ })
  beta().focus()
  resize(1000)
  expect(beta()).toHaveFocus()
  resize(390)
  expect(beta()).toHaveFocus()
  resize(1000)
  rerender(tree([...items, { id: 'extra', name: 'Extra', status: 'ready' }]))
  expect(screen.getByRole('textbox', { name: 'Поиск по целям' })).toBeVisible()
  expect(beta()).toHaveFocus()
  rerender(tree(items))
  expect(beta()).toHaveFocus()
  const outside = screen.getByRole('textbox', { name: 'Outside' })
  outside.focus()
  resize(390)
  expect(outside).toHaveFocus()
  screen.getByRole('textbox', { name: 'Поиск по целям' }).focus()
  resize(1000)
  expect(beta()).not.toHaveFocus()
})

const threeTargets = items.filter(item => ['a', 'b', 'w'].includes(item.id))
  .map(item => item.id === 'w' ? { ...item, name: 'Gamma' } : item)

it('moves from the focused result when filtering hides the selection', async () => {
  const user = userEvent.setup()
  render(<Fixture targets={threeTargets} />)
  const issues = screen.getByRole('radio', { name: 'Проблемы (2)' })
  const alpha = screen.getByRole('button', { name: /Alpha/ })
  await user.click(issues)
  expect(screen.getByText('Current: b')).toBeVisible()
  await user.tab()
  expect(alpha).toHaveFocus()
  await user.keyboard('{ArrowDown}')
  expect(screen.getByRole('button', { name: /Gamma/, pressed: true })).toHaveFocus()
  await user.click(screen.getByRole('radio', { name: 'Все' }))
  await user.click(screen.getByRole('button', { name: /Beta/ }))
  await user.click(issues)
  await user.tab()
  await user.keyboard('{Enter}')
  expect(alpha).toHaveAttribute('aria-pressed', 'true')
})

it.each([Drawer, Dialog])('navigates targets and activates the focused option once inside %p', async Modal => {
  const user = userEvent.setup()
  const onSelect = vi.fn()
  const background = vi.fn()
  function ModalTargets() {
    const [selected, setSelected] = useState('b')
    return <Modal title="Edit targets" open onClose={() => {}}>
      <TargetSelector items={threeTargets} selectedId={selected} onSelect={id => {
        setSelected(id)
        onSelect(id)
      }} />
    </Modal>
  }
  render(<>
    <TargetSelector items={threeTargets} selectedId="b" onSelect={background} />
    <ModalTargets />
  </>)
  const dialog = within(screen.getByRole('dialog', { name: 'Edit targets' }))
  dialog.getByRole('button', { name: /Beta/ }).focus()
  await user.keyboard('{ArrowUp}')
  expect(dialog.getByRole('button', { name: /Gamma/, pressed: true })).toHaveFocus()
  await user.keyboard('{ArrowUp}')
  expect(dialog.getByRole('button', { name: /Alpha/, pressed: true })).toHaveFocus()
  await user.keyboard('{ArrowDown}')
  expect(dialog.getByRole('button', { name: /Gamma/, pressed: true })).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(onSelect.mock.calls).toEqual([['w'], ['a'], ['w'], ['w']])
  expect(background).not.toHaveBeenCalled()
})
