import { act, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { useState, type ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { ToastProvider, useNotificationFeed, useToast } from './toast'

function feed(keepHistory?: boolean | number) {
  function Wrapper({ children }: { children: ReactNode }) {
    return <ToastProvider keepHistory={keepHistory} maxVisible={0}>{children}</ToastProvider>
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

it('preserves active persistent actions on demand and consumes a one-shot action only once', () => {
  const enabled = feed(2)
  const onAct = vi.fn()
  const onDismiss = vi.fn()
  act(() => {
    enabled.current.toast.show({ id: 'undo', duration: null, action: { label: 'Undo', onAct }, onDismiss })
    enabled.current.toast.show({ message: 'An event' })
  })
  act(() => enabled.current.feed.clearHistory({ keepPersistentActions: true }))
  expect(enabled.current.feed.entries.map(entry => entry.id)).toEqual(['undo'])
  const action = enabled.current.feed.entries[0].actions[0]
  act(() => { action.onAct(); action.onAct() })
  expect(onAct).toHaveBeenCalledOnce()
  expect(onDismiss).toHaveBeenCalledOnce()
  expect(enabled.current.feed.entries[0].actions).toEqual([])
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
