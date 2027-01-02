import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { PlatformProvider, useHeroUIExitGuard } from './platform-provider'

function StandaloneGuard({ children }: { children: ReactNode }) {
  useHeroUIExitGuard()
  return children
}

it.each([
  ['modal-container', PlatformProvider],
  ['drawer-content', StandaloneGuard],
] as const)('blocks activation immediately on exit of %s', (slot, Provider) => {
  const action = vi.fn()
  const modal = (exiting?: true) => (
    <Provider>
      <div data-slot={slot} data-exiting={exiting}>
        <button
          onClick={action} onKeyDown={action} onKeyUp={action} onPointerDown={action} onPointerUp={action}
          onMouseDown={action} onMouseUp={action} onTouchStart={action} onTouchEnd={action}
        >Действие</button>
      </div>
    </Provider>
  )
  const { rerender } = render(modal())
  const button = screen.getByRole('button')
  fireEvent.click(button)
  expect(action).toHaveBeenCalledOnce()
  action.mockClear()

  rerender(modal(true))
  for (const key of ['Enter', ' ']) {
    expect(fireEvent.keyDown(button, { key })).toBe(false)
    expect(fireEvent.keyUp(button, { key })).toBe(false)
  }
  expect(fireEvent.pointerDown(button)).toBe(false)
  expect(fireEvent.pointerUp(button)).toBe(false)
  expect(fireEvent.mouseDown(button)).toBe(false)
  expect(fireEvent.mouseUp(button)).toBe(false)
  expect(fireEvent.touchStart(button)).toBe(false)
  expect(fireEvent.touchEnd(button)).toBe(false)
  expect(fireEvent.click(button)).toBe(false)
  expect(action).not.toHaveBeenCalled()

  rerender(modal())
  fireEvent.click(button)
  expect(action).toHaveBeenCalledOnce()
})
