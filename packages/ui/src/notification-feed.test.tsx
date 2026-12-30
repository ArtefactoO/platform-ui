import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react'
import { StrictMode, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { ToastProvider, useNotificationFeed, useToast } from './toast'

afterEach(() => { vi.useRealTimers() })

function feed(keepHistory?: boolean | number, maxVisible = 0) {
  function Wrapper({ children }: { children: ReactNode }) {
    return <ToastProvider keepHistory={keepHistory} maxVisible={maxVisible}>{children}</ToastProvider>
  }
  return renderHook(() => ({ toast: useToast(), feed: useNotificationFeed() }), { wrapper: Wrapper }).result
}

function changingFeed(keepHistory: boolean | number, maxVisible: number) {
  let setLimit!: (limit: boolean | number) => void
  function Wrapper({ children }: { children: ReactNode }) {
    const [limit, setHistoryLimit] = useState(keepHistory)
    setLimit = setHistoryLimit
    return <ToastProvider keepHistory={limit} maxVisible={maxVisible}>{children}</ToastProvider>
  }
  const { result } = renderHook(() => ({ toast: useToast(), feed: useNotificationFeed() }), {
    wrapper: Wrapper,
    reactStrictMode: true,
  })
  return { result, setLimit: (limit: boolean | number) => act(() => setLimit(limit)) }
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

it.each([false, true])('programmatic dismiss keeps the read entry and removes its persistent action (closed first: %s)', closeFirst => {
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
  expect(enabled.current.feed.unreadCount).toBe(1)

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
  expect(enabled.current.feed.entries).toMatchObject([
    { id: 'running', read: true, actions: [] },
    { id: 'other', read: false },
  ])
  expect(enabled.current.feed.unreadCount).toBe(0)
  expect(onAct).toHaveBeenCalledTimes(closeFirst ? 1 : 0)
  expect(onDismiss).toHaveBeenCalledOnce()
})

it.each(['close', 'action', 'keepOpen', 'dismiss', 'dismissAll'] as const)(
  'marks a visible toast read and keeps its history after %s',
  (method) => {
    const enabled = feed(true, 1)
    const onAct = vi.fn()
    const { toast } = enabled.current
    act(() => {
      toast.show({
        id: 'event', title: 'Event', duration: null,
        action: { label: 'Inspect', onAct, keepOpen: method === 'keepOpen' },
      })
    })
    expect(enabled.current.feed.entries).toMatchObject([{ id: 'event', read: false }])
    expect(enabled.current.feed.unreadCount).toBe(0)

    if (method === 'close') fireEvent.click(screen.getByRole('button', { name: 'Закрыть уведомление' }))
    if (method === 'action' || method === 'keepOpen') {
      fireEvent.click(screen.getByRole('button', { name: 'Inspect' }))
      expect(onAct).toHaveBeenCalledOnce()
    }
    if (method === 'dismiss') act(() => toast.dismiss('event'))
    if (method === 'dismissAll') act(() => toast.dismissAll())

    expect(enabled.current.feed.entries).toMatchObject([{ id: 'event', read: true }])
    expect(enabled.current.feed.unreadCount).toBe(0)
    if (method === 'keepOpen') expect(screen.getByRole('status')).toHaveTextContent('Event')
  },
)

it.each(['expire', 'close'] as const)('counts the queue, then updates on promotion and %s', (method) => {
  vi.useFakeTimers()
  const enabled = feed(true, 1)
  const { toast } = enabled.current
  act(() => {
    toast.show({ id: 'queued', title: 'Queued', duration: 100 })
    toast.show({ id: 'front', title: 'Front', duration: null })
  })
  expect(enabled.current.feed.unreadCount).toBe(1)
  expect(screen.getByRole('status')).toHaveTextContent('Front')
  act(() => vi.advanceTimersByTime(200))
  expect(enabled.current.feed.unreadCount).toBe(1)

  act(() => toast.dismiss('front'))
  expect(screen.getByRole('status')).toHaveTextContent('Queued')
  expect(enabled.current.feed.unreadCount).toBe(0)
  if (method === 'expire') act(() => vi.advanceTimersByTime(100))
  else fireEvent.click(screen.getByRole('button', { name: 'Закрыть уведомление' }))
  expect(enabled.current.feed.entries).toMatchObject([
    { id: 'front', read: true },
    { id: 'queued', read: method === 'close' },
  ])
  expect(enabled.current.feed.unreadCount).toBe(method === 'expire' ? 1 : 0)
})

it('marks queued toasts read through the overflow control even with no visible slots', () => {
  const enabled = feed(true)
  act(() => {
    enabled.current.toast.show({ id: 'a', title: 'First' })
    enabled.current.toast.show({ id: 'b', title: 'Second' })
  })
  expect(enabled.current.feed.unreadCount).toBe(2)
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Скрыть все' }))
  expect(enabled.current.feed.entries).toMatchObject([{ id: 'b', read: true }, { id: 'a', read: true }])
  expect(enabled.current.feed.unreadCount).toBe(0)
})

it('tracks maxVisible in StrictMode and preserves the snapshot when the badge does not change', () => {
  let toast!: ReturnType<typeof useToast>
  let snapshot!: ReturnType<typeof useNotificationFeed>
  function Capture() {
    toast = useToast()
    snapshot = useNotificationFeed()
    return null
  }

  const surface = (maxVisible: number) => (
    <StrictMode><ToastProvider keepHistory maxVisible={maxVisible}><Capture /></ToastProvider></StrictMode>
  )
  const { rerender } = render(surface(1))
  act(() => { toast.show({ id: 'event', title: 'Event', duration: null }) })
  expect(snapshot.unreadCount).toBe(0)
  const entries = snapshot.entries
  rerender(surface(0))
  expect(snapshot.unreadCount).toBe(1)
  expect(snapshot.entries).toBe(entries)
  rerender(surface(1))
  expect(snapshot.unreadCount).toBe(0)
  act(() => snapshot.markAllRead())
  expect(snapshot.entries).toMatchObject([{ id: 'event', read: true }])
  const readSnapshot = snapshot
  rerender(surface(0))
  expect(snapshot).toBe(readSnapshot)
})

it('makes a repeated ID unread again without counting it until the updated toast expires', () => {
  vi.useFakeTimers()
  const enabled = feed(true, 1)
  const { toast } = enabled.current
  act(() => {
    toast.show({ id: 'event', title: 'First version', duration: null })
    enabled.current.feed.markAllRead()
  })
  expect(enabled.current.feed.entries).toMatchObject([{ title: 'First version', read: true }])
  act(() => { toast.show({ id: 'event', title: 'Update', duration: 100 }) })
  expect(enabled.current.feed.entries).toMatchObject([{ title: 'Update', read: false }])
  expect(enabled.current.feed.unreadCount).toBe(0)
  act(() => vi.advanceTimersByTime(100))
  expect(enabled.current.feed.unreadCount).toBe(1)
  act(() => toast.dismiss('event'))
  expect(enabled.current.feed.entries).toMatchObject([{ title: 'Update', read: true }])
  expect(enabled.current.feed.unreadCount).toBe(0)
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

it('settles the current history through a dismissAll captured before history was enabled', () => {
  const { result, setLimit } = changingFeed(false, 2)
  const { show, dismissAll } = result.current.toast
  act(() => {
    show({ id: 'a', title: 'A', duration: null, action: { label: 'Dismiss all', onAct: dismissAll } })
  })
  setLimit(true)
  act(() => {
    result.current.toast.show({ id: 'b', title: 'B', duration: null, action: { label: 'Open B', onAct: vi.fn() } })
  })
  expect(result.current.feed.entries).toMatchObject([{ id: 'b', read: false, actions: [{ label: 'Open B' }] }])

  fireEvent.click(screen.getByRole('button', { name: 'Dismiss all' }))
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  expect(result.current.feed.entries).toMatchObject([{ id: 'b', read: true, actions: [] }])
  act(() => { result.current.toast.show({ id: 'c', title: 'C', duration: null }) })
  expect(screen.getByRole('status')).toHaveTextContent('C')
  expect(result.current.feed.unreadCount).toBe(0)
})

it('promotes the queued toast through a dismiss captured before history was enabled', () => {
  const { result, setLimit } = changingFeed(false, 1)
  const { dismiss } = result.current.toast
  setLimit(true)
  act(() => {
    result.current.toast.show({ id: 'a', title: 'A', duration: null })
    result.current.toast.show({ id: 'b', title: 'B', duration: null })
  })
  expect(screen.getByRole('status')).toHaveTextContent('B')
  expect(result.current.feed.unreadCount).toBe(1)

  act(() => dismiss('b'))
  expect(screen.getByRole('status')).toHaveTextContent('A')
  expect(result.current.feed.entries).toMatchObject([{ id: 'b', read: true }, { id: 'a', read: false }])
  expect(result.current.feed.unreadCount).toBe(0)
})

it('applies the reduced history limit to show captured by a toast action', () => {
  const { result, setLimit } = changingFeed(true, 2)
  const { show } = result.current.toast
  act(() => {
    show({ id: 'a', title: 'A', duration: null, action: {
      label: 'Show B',
      onAct: () => { show({ id: 'b', title: 'B', duration: null }) },
    } })
  })
  setLimit(1)

  fireEvent.click(screen.getByRole('button', { name: 'Show B' }))
  expect(screen.getByRole('status')).toHaveTextContent('B')
  expect(result.current.feed.entries).toHaveLength(1)
  expect(result.current.feed.entries[0]).toMatchObject({ id: 'b', read: false })
  expect(result.current.feed.unreadCount).toBe(0)
})

it('uses the committed history and visibility when a child calls a saved show from a layout effect', () => {
  function App({ active }: { active: boolean }) {
    const show = useRef(useToast().show)
    const { entries, unreadCount } = useNotificationFeed()
    useLayoutEffect(() => {
      if (active) show.current({ id: 'event', title: 'Event', duration: null })
    }, [active])
    return <output aria-label="History totals">{entries.length}:{unreadCount}</output>
  }

  const surface = (active: boolean) => (
    <ToastProvider keepHistory={active} maxVisible={active ? 0 : 1}><App active={active} /></ToastProvider>
  )
  const { rerender } = render(surface(false), { reactStrictMode: true })
  rerender(surface(true))
  expect(screen.getByLabelText('History totals')).toHaveTextContent('1:1')
  expect(within(screen.getByRole('region', { name: 'Уведомления' })).queryByRole('status')).not.toBeInTheDocument()
})

it('invalidates persistent actions held from a discarded notification history', () => {
  const { result, setLimit } = changingFeed(true, 1)
  const onAct = vi.fn()
  act(() => {
    result.current.toast.show({ title: 'A', duration: null, action: { label: 'Inspect', keepOpen: true, onAct } })
  })
  const [action] = result.current.feed.entries[0].actions
  setLimit(false)
  setLimit(true)
  act(() => action.onAct())
  expect(onAct).not.toHaveBeenCalled()
  expect(result.current.feed.entries).toEqual([])
})
