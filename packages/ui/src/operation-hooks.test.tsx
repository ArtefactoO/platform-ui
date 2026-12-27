import { StrictMode, type ReactNode } from 'react'
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ToastProvider, useToast } from './toast'
import { useAdaptivePoll } from './use-adaptive-poll'
import { useOperationToast } from './use-operation-toast'

function Wrapper({ children }: { children: ReactNode }) {
  return <StrictMode><ToastProvider>{children}</ToastProvider></StrictMode>
}

function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>((complete) => { resolve = complete })
  return { promise, resolve }
}

it('dismisses the latest toast once for close, timeout and programmatic dismissal', async () => {
  vi.useFakeTimers()
  try {
    const original = vi.fn()
    const manual = vi.fn()
    const timeout = vi.fn()
    const program = vi.fn()
    const all = vi.fn()
    const { result } = renderHook(useToast, { wrapper: Wrapper })
    act(() => {
      result.current.show({ id: 'reused', message: 'Old toast', onDismiss: original })
      result.current.show({ id: 'reused', message: 'New toast', onDismiss: manual, duration: null })
      result.current.show({ message: 'Timed toast', onDismiss: timeout, duration: 50 })
      result.current.show({ id: 'program', message: 'Programmatic toast', onDismiss: program })
    })
    expect(original).not.toHaveBeenCalled()
    act(() => {
      result.current.dismiss('program')
      result.current.dismiss('program')
    })
    expect(program).toHaveBeenCalledOnce()
    fireEvent.click(screen.getAllByRole('button', { name: 'Закрыть уведомление' }).at(-1)!)
    expect(manual).toHaveBeenCalledOnce()
    await act(() => vi.advanceTimersByTimeAsync(60))
    expect(timeout).toHaveBeenCalledOnce()
    act(() => {
      result.current.show({ message: 'Last toast', onDismiss: all })
      result.current.dismissAll()
      result.current.dismissAll()
    })
    expect(all).toHaveBeenCalledOnce()
    expect(original).not.toHaveBeenCalled()
  } finally {
    vi.useRealTimers()
  }
})

it('pins partial and failed operations, clears on unmount and stays dismissed', async () => {
  vi.useFakeTimers()
  try {
    const dismiss = vi.fn()
    const { result, unmount } = renderHook(useOperationToast, { wrapper: Wrapper })
    act(() => {
      result.current.start({ title: 'Working' })
      result.current.update({ title: 'Partially applied', duration: 1 }, 'partial')
    })
    await act(() => vi.advanceTimersByTimeAsync(10))
    expect(screen.getByText('Partially applied')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Закрыть уведомление' }))
    act(() => result.current.update({ title: 'Late update' }))
    expect(screen.queryByText('Late update')).not.toBeInTheDocument()
    act(() => result.current.fail({ title: 'Failed', duration: 1, onDismiss: dismiss }))
    await act(() => vi.advanceTimersByTimeAsync(10))
    expect(screen.getByText('Failed')).toBeInTheDocument()
    unmount()
    expect(dismiss).toHaveBeenCalledOnce()
  } finally {
    vi.useRealTimers()
  }
})

it('ignores saved completion callbacks after the child unmounts while its provider stays active', async () => {
  let operation!: ReturnType<typeof useOperationToast>
  function Child() {
    operation = useOperationToast()
    return null
  }
  const done = deferred()
  const { rerender } = render(<Wrapper><Child /></Wrapper>)
  const saved = operation
  let token!: symbol
  act(() => { token = saved.start({ title: 'Child operation' }) })
  const completion = done.promise.then(() => {
    saved.fail({ title: 'Late failure' })
    saved.succeed({ title: 'Late success' }, token)
  })
  rerender(<Wrapper><p>Provider retained</p></Wrapper>)
  await act(async () => { done.resolve(); await completion })
  expect(screen.getByText('Provider retained')).toBeVisible()
  expect(screen.queryByText('Late failure')).not.toBeInTheDocument()
  expect(screen.queryByText('Late success')).not.toBeInTheDocument()
})

it('ignores older results and accepts the current token after overlapping starts', async () => {
  const { result } = renderHook(useOperationToast, { wrapper: Wrapper })
  const first = deferred()
  const second = deferred()
  const operation = result.current
  let oldRun!: symbol
  let currentRun!: symbol
  act(() => {
    oldRun = operation.start({ title: 'A running' })
    currentRun = operation.start({ title: 'B running' })
  })
  const oldCompletion = first.promise.then(() => {
    operation.succeed({ title: 'A success' }, oldRun)
    operation.fail({ title: 'A failure' })
    operation.clear(oldRun)
  })
  const currentCompletion = second.promise.then(() => operation.succeed({ title: 'B success' }, currentRun))

  await act(async () => { first.resolve(); await oldCompletion })
  expect(screen.getByText('B running')).toBeInTheDocument()
  expect(screen.queryByText('A success')).not.toBeInTheDocument()
  expect(screen.queryByText('A failure')).not.toBeInTheDocument()
  await act(async () => { second.resolve(); await currentCompletion })
  expect(screen.getByText('B success')).toBeInTheDocument()
})

it('aborts on hide, starts immediately on show, uses its schedule and stops on false', async () => {
  vi.useFakeTimers()
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
  try {
    let finish!: () => void
    const initial = new Promise<void>((resolve) => { finish = resolve })
    const poll = vi.fn<(signal: AbortSignal) => Promise<void | boolean>>()
      .mockReturnValueOnce(initial).mockResolvedValueOnce(undefined).mockResolvedValueOnce(false)
    const { unmount } = renderHook(() => useAdaptivePoll(poll, { stages: [{ intervalMs: 120 }] }))
    expect(poll).toHaveBeenCalledOnce()
    visibility.mockReturnValue('hidden')
    fireEvent(document, new Event('visibilitychange'))
    expect(poll.mock.calls[0][0].aborted).toBe(true)
    await act(async () => { finish(); await vi.advanceTimersByTimeAsync(200) })
    expect(poll).toHaveBeenCalledOnce()
    visibility.mockReturnValue('visible')
    await act(async () => { fireEvent(document, new Event('visibilitychange')) })
    expect(poll).toHaveBeenCalledTimes(2)
    await act(() => vi.advanceTimersByTimeAsync(119))
    expect(poll).toHaveBeenCalledTimes(2)
    await act(() => vi.advanceTimersByTimeAsync(121))
    expect(poll).toHaveBeenCalledTimes(3)
    unmount()
  } finally {
    visibility.mockRestore()
    vi.useRealTimers()
  }
})
