import { act, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ActiveOperationsPanel } from './active-operations-panel'
import { StageProgress } from './stage-progress'

const animate = vi.fn()
const cancel = vi.fn()

function mockAnimations() {
  animate.mockReset().mockImplementation(() => ({ cancel, finished: new Promise(() => {}) }))
  cancel.mockReset()
  Object.defineProperty(Element.prototype, 'animate', { value: animate, configurable: true })
}

afterEach(() => {
  Reflect.deleteProperty(Element.prototype, 'animate')
  delete document.documentElement.dataset.motion
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function Queue({ active = false, removed = false, onFocusMissing }: {
  active?: boolean; removed?: boolean; onFocusMissing?: (id: string) => void
}) {
  return (
    <div data-operation-scope="" style={{ overflowY: 'auto' }}>
      <ActiveOperationsPanel title="Running" items={active ? ['job'] : []} getItemId={id => id}
        emptyMessage="Idle" count={active ? 4 : undefined} onFocusMissing={onFocusMissing}
        renderItem={() => (
          <>
            <button data-operation-focus="details">Active details</button>
            <StageProgress label="Checking" />
          </>
        )} />
      {!active && !removed && (
        <div data-operation-id="job" tabIndex={-1}>
          <button data-operation-focus="details">Queue details</button>
        </div>
      )}
      <div data-operation-id="stable">Unchanged job</div>
    </div>
  )
}

it('preserves the visible anchor on a background update', () => {
  const { rerender, container } = render(<Queue />)
  const scroller = container.firstElementChild as HTMLElement
  vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 100))
  const anchor = screen.getByText('Unchanged job')
  const bounds = vi.spyOn(anchor, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 45, 80, 20))
  const reveal = vi.spyOn(Element.prototype, 'scrollIntoView')
  scroller.scrollTop = 90

  bounds.mockReturnValueOnce(new DOMRect(0, 45, 80, 20)).mockReturnValue(new DOMRect(0, 75, 80, 20))
  rerender(<Queue active />)
  expect(scroller.scrollTop).toBe(120)
  expect(screen.getByText('(4)')).toBeVisible()
  expect(reveal).not.toHaveBeenCalled()
})

it('restores and reveals the corresponding control in both directions', () => {
  const { rerender } = render(<Queue />)
  const reveal = vi.spyOn(Element.prototype, 'scrollIntoView')
  screen.getByRole('button', { name: 'Queue details' }).focus()

  rerender(<Queue active />)
  const active = screen.getByRole('button', { name: 'Active details' })
  expect(active).toHaveFocus()
  expect(reveal.mock.contexts.at(-1)).toBe(active)
  expect(reveal).toHaveBeenLastCalledWith({ block: 'nearest', inline: 'nearest', behavior: 'instant' })

  rerender(<Queue />)
  const queued = screen.getByRole('button', { name: 'Queue details' })
  expect(queued).toHaveFocus()
  expect(reveal.mock.contexts.at(-1)).toBe(queued)
  expect(screen.getByText('Idle')).toBeVisible()
})

it('leaves the start of the scroll area visible when a job enters the panel', () => {
  const { rerender, container } = render(<Queue />)
  const scroller = container.firstElementChild as HTMLElement
  vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 100))
  vi.spyOn(screen.getByText('Unchanged job'), 'getBoundingClientRect')
    .mockReturnValueOnce(new DOMRect(0, 45, 80, 20)).mockReturnValue(new DOMRect(0, 75, 80, 20))
  rerender(<Queue active />)
  expect(scroller.scrollTop).toBe(0)
})

it('returns focus to the panel heading and reports the ID if the row is gone', () => {
  const onFocusMissing = vi.fn()
  const reveal = vi.spyOn(Element.prototype, 'scrollIntoView')
  const { rerender } = render(<Queue active onFocusMissing={onFocusMissing} />)
  screen.getByRole('button', { name: 'Active details' }).focus()
  rerender(<Queue removed onFocusMissing={onFocusMissing} />)
  const heading = screen.getByText('Running')
  expect(heading).toHaveFocus()
  expect(reveal.mock.contexts.at(-1)).toBe(heading)
  expect(onFocusMissing).toHaveBeenCalledExactlyOnceWith('job')
})

it('animates only new rows and cancels both animations when motion is disabled', async () => {
  mockAnimations()
  const { rerender } = render(<Queue />)
  rerender(<Queue active />)
  expect(animate).toHaveBeenCalledTimes(2)
  expect(animate).toHaveBeenCalledWith(
    [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
    { duration: 210, easing: 'cubic-bezier(.16, 1, .3, 1)' },
  )
  rerender(<Queue active />)
  expect(animate).toHaveBeenCalledTimes(2)
  await act(async () => { document.documentElement.dataset.motion = 'reduced' })
  await waitFor(() => expect(cancel).toHaveBeenCalledTimes(2))
  rerender(<Queue />)
  rerender(<Queue active />)
  expect(animate).toHaveBeenCalledTimes(2)
})

it('honors system reduced motion before an explicit override', () => {
  mockAnimations()
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  const { rerender } = render(<Queue />)
  rerender(<Queue active />)
  expect(animate).not.toHaveBeenCalled()
  document.documentElement.dataset.motion = 'full'
  rerender(<Queue />)
  rerender(<Queue active />)
  expect(animate).toHaveBeenCalledTimes(2)
})
