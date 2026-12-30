import { act, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { useState, type ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { ToastProvider, useNotificationFeed, useToast } from './toast'

function feed(keepHistory?: boolean | number, maxVisible = 0) {
  function Wrapper({ children }: { children: ReactNode }) {
    return <ToastProvider keepHistory={keepHistory} maxVisible={maxVisible}>{children}</ToastProvider>
  }
  return renderHook(() => ({ toast: useToast(), feed: useNotificationFeed() }), { wrapper: Wrapper }).result
}

it('keeps history disabled by default and bounds the enabled feed', () => {
  const disabled = feed()
  act(() => { disabled.current.toast.show({ message: 'Hidden from history' }) })
  expect(disabled.current.feed.entries).toEqual([])

  const enabled = feed(true)
  act(() => {
    for (let index = 0; index < 65; index++) enabled.current.toast.show({ id: String(index), message: String(index) })
  })
  expect(enabled.current.feed.entries).toHaveLength(60)
  expect(enabled.current.feed.unreadCount).toBe(60)
  act(() => enabled.current.feed.markAllRead())
  expect(enabled.current.feed.unreadCount).toBe(0)
  act(() => { enabled.current.toast.show({ id: '60', message: 'Updated' }) })
  expect(enabled.current.feed.entries[0]).toMatchObject({ id: '60', title: 'Updated', read: false })
  expect(enabled.current.feed.entries).toHaveLength(60)
  expect(enabled.current.feed.unreadCount).toBe(1)
})

it('consumes a live one-shot action only once', () => {
  const enabled = feed(true)
  const onAct = vi.fn()
  const onDismiss = vi.fn()
  act(() => {
    enabled.current.toast.show({ duration: null, action: { label: 'Undo', onAct }, onDismiss })
  })
  const action = enabled.current.feed.entries[0].actions[0]
  act(() => { action.onAct(); action.onAct() })
  expect(onAct).toHaveBeenCalledOnce()
  expect(onDismiss).toHaveBeenCalledOnce()
  expect(enabled.current.feed.entries[0].actions).toEqual([])
})

it('retains only persistent keepOpen actions after dismissAll', () => {
  const enabled = feed(true)
  const inspect = vi.fn()
  const undo = vi.fn()
  const temporary = vi.fn()
  act(() => {
    enabled.current.toast.show({
      id: 'ongoing', duration: null, action: { label: 'Undo', onAct: undo },
      actions: [{ label: 'Inspect', onAct: inspect, keepOpen: true }],
    })
    enabled.current.toast.show({ id: 'temporary', action: { label: 'Temporary', onAct: temporary, keepOpen: true } })
  })
  const { entries } = enabled.current.feed
  const [temporaryAction] = entries[0].actions
  const [undoAction, inspectAction] = entries[1].actions
  act(() => {
    enabled.current.toast.dismissAll()
    temporaryAction.onAct()
    undoAction.onAct()
    inspectAction.onAct()
  })
  expect(enabled.current.feed.entries.map(entry => entry.actions)).toEqual([[], [inspectAction]])
  expect(temporary).not.toHaveBeenCalled()
  expect(undo).not.toHaveBeenCalled()
  expect(inspect).toHaveBeenCalledOnce()
  act(() => enabled.current.feed.clearHistory())
  expect(enabled.current.feed.entries).toEqual([])
})

it.each([false, true])('programmatic dismiss removes a persistent action after manual close: %s', closeFirst => {
  const enabled = feed(true, 1)
  const onAct = vi.fn()
  const onDismiss = vi.fn()
  act(() => {
    enabled.current.toast.show({ id: 'other', message: 'Other notification' })
    enabled.current.toast.show({
      id: 'running', title: 'Running job', duration: null, onDismiss,
      action: { label: 'Inspect', onAct, keepOpen: true },
    })
  })
  const [action] = enabled.current.feed.entries[0].actions
  expect(enabled.current.feed.unreadCount).toBe(2)

  if (closeFirst) {
    fireEvent.click(screen.getByRole('button', { name: 'Закрыть уведомление' }))
    expect(enabled.current.feed.entries[0].actions).toEqual([action])
    act(() => action.onAct())
    expect(onAct).toHaveBeenCalledOnce()
  }

  act(() => {
    enabled.current.toast.dismiss('running')
    enabled.current.toast.dismiss('running')
    action.onAct()
  })
  expect(enabled.current.feed.entries.map(entry => entry.id)).toEqual(['other'])
  expect(enabled.current.feed.unreadCount).toBe(1)
  expect(onAct).toHaveBeenCalledTimes(closeFirst ? 1 : 0)
  expect(onDismiss).toHaveBeenCalledOnce()
})

it('preserves only entries with persistent keepOpen actions when requested', () => {
  const enabled = feed(true)
  const undo = { label: 'Undo', onAct: vi.fn() }
  const inspect = { label: 'Inspect', onAct: vi.fn(), keepOpen: true }
  act(() => {
    const { toast } = enabled.current
    toast.show({ id: 'undo', duration: null, action: undo })
    toast.show({ id: 'temporary', action: inspect })
    toast.show({ id: 'ongoing', duration: null, action: inspect })
    enabled.current.feed.clearHistory({ keepPersistentActions: true })
  })
  expect(enabled.current.feed.entries.map(entry => entry.id)).toEqual(['ongoing'])
})

it.each([false, true])('invalidates actions replaced under the same ID (dismissed: %s)', dismissed => {
  const enabled = feed(true)
  const old = vi.fn()
  const current = vi.fn()
  const show = (onAct: () => void) =>
    enabled.current.toast.show({ id: 'same', duration: 0, action: { label: 'Inspect', keepOpen: true, onAct } })
  act(() => { show(old) })
  const [stale] = enabled.current.feed.entries[0].actions
  if (dismissed) act(() => enabled.current.toast.dismiss('same'))
  act(() => {
    show(current)
    stale.onAct()
  })
  act(() => enabled.current.feed.entries[0].actions[0].onAct())
  expect(old).not.toHaveBeenCalled()
  expect(current).toHaveBeenCalledOnce()
})

it('drops history while disabled without remounting application children', () => {
  function App() {
    const [count, setCount] = useState(0)
    const toast = useToast()
    const { entries } = useNotificationFeed()
    return <>
      <button onClick={() => {
        setCount(value => value + 1)
        toast.show({ message: 'Event' })
      }}>Send</button>
      <output>{count}:{entries.length}</output>
    </>
  }

  const surface = (keepHistory: boolean) => <ToastProvider keepHistory={keepHistory}><App /></ToastProvider>
  const { rerender } = render(surface(false))
  const send = screen.getByRole('button', { name: 'Send' })
  const output = document.querySelector('output')
  fireEvent.click(send)
  expect(output).toHaveTextContent('1:0')
  rerender(surface(true))
  fireEvent.click(send)
  expect(output).toHaveTextContent('2:1')
  rerender(surface(false))
  expect(output).toHaveTextContent('2:0')
  fireEvent.click(send)
  rerender(surface(true))
  expect(output).toHaveTextContent('3:0')
  expect(screen.getByRole('button', { name: 'Send' })).toBe(send)
})

it.each([
  { method: 'clearHistory', totals: '0:0', startEnabled: true },
  { method: 'markAllRead', totals: '1:0', startEnabled: true },
  { method: 'clearHistory', totals: '0:0', startEnabled: false },
  { method: 'markAllRead', totals: '1:0', startEnabled: false },
] as const)('handles show and $method from the first empty snapshot (enabled at mount: $startEnabled)', ({
  method, totals, startEnabled,
}) => {
  function App() {
    const toast = useToast()
    const history = useNotificationFeed()
    return <>
      <button onClick={() => {
        toast.show({ message: 'First event' })
        history[method]()
      }}>Send first event</button>
      <output aria-label="History totals">{history.entries.length}:{history.unreadCount}</output>
    </>
  }

  const surface = (keepHistory: boolean) => <ToastProvider keepHistory={keepHistory}><App /></ToastProvider>
  const { rerender } = render(surface(startEnabled))
  if (!startEnabled) rerender(surface(true))
  expect(screen.getByLabelText('History totals')).toHaveTextContent('0:0')
  fireEvent.click(screen.getByRole('button', { name: 'Send first event' }))
  expect(screen.getByLabelText('History totals')).toHaveTextContent(totals)
})
