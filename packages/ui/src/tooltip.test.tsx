import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Dialog } from './dialog'
import { Drawer } from './drawer'
import { Tooltip } from './tooltip'
import type { TooltipSide } from './tooltip'

beforeEach(() => {
  fireEvent.keyDown(window, { key: 'Tab' })
})

describe('Tooltip', () => {
  let anchor: DOMRect
  let tooltip: DOMRect
  let measuredWhileHidden: boolean

  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('innerWidth', 600)
    vi.stubGlobal('innerHeight', 300)
    anchor = new DOMRect(284, 134, 32, 32)
    tooltip = new DOMRect(0, 0, 120, 24)
    measuredWhileHidden = false
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.getAttribute('role') === 'tooltip') {
        measuredWhileHidden ||= this.style.visibility === 'hidden'
        return tooltip
      }
      return anchor
    })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  function focusHint(side: TooltipSide = 'top', content = 'Подсказка') {
    render(<Tooltip content={content} side={side}><button type="button">Действие</button></Tooltip>)
    act(() => screen.getByRole('button', { name: 'Действие' }).focus())
    return screen.getByRole('tooltip')
  }

  function expectInsideViewport(hint: HTMLElement) {
    const left = Number.parseFloat(hint.style.left)
    const top = Number.parseFloat(hint.style.top)
    expect(left).toBeGreaterThanOrEqual(8)
    expect(top).toBeGreaterThanOrEqual(8)
    expect(left + tooltip.width).toBeLessThanOrEqual(window.innerWidth - 8)
    expect(top + tooltip.height).toBeLessThanOrEqual(window.innerHeight - 8)
  }

  it('opens after the pointer delay and closes on Escape', () => {
    render(
      <Tooltip content="Синхронизировать">
        <button type="button">Действие</button>
      </Tooltip>,
    )
    const button = screen.getByRole('button', { name: 'Действие' })
    fireEvent.pointerEnter(button)
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    act(() => vi.advanceTimersByTime(350))
    expect(screen.getByRole('tooltip')).toHaveTextContent('Синхронизировать')

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('opens immediately for keyboard focus', () => {
    render(
      <Tooltip content="Копировать">
        <button type="button">Copy</button>
      </Tooltip>,
    )
    act(() => screen.getByRole('button', { name: 'Copy' }).focus())
    expect(screen.getByRole('tooltip')).toHaveTextContent('Копировать')
  })

  it.each([
    ['top', 240, 102],
    ['bottom', 240, 174],
    ['left', 156, 138],
    ['right', 324, 138],
  ] as const)('keeps the preferred %s side when it fits', (side, left, top) => {
    const hint = focusHint(side)
    expect(hint).toHaveAttribute('data-side', side)
    expect(hint).toHaveStyle({ left: `${left}px`, top: `${top}px`, visibility: 'visible' })
    expectInsideViewport(hint)
  })

  it.each([
    ['top', 'bottom', 100, 2],
    ['bottom', 'top', 100, 266],
    ['left', 'right', 2, 100],
    ['right', 'left', 566, 100],
  ] as const)('flips %s to %s at the viewport boundary', (preferred, actual, left, top) => {
    anchor = new DOMRect(left, top, 32, 32)
    const hint = focusHint(preferred)
    expect(hint).toHaveAttribute('data-side', actual)
    expectInsideViewport(hint)
  })

  it.each([[0, 0], [568, 0], [0, 268], [568, 268]] as const)('clamps a corner hint at %s,%s', (left, top) => {
    anchor = new DOMRect(left, top, 32, 32)
    expectInsideViewport(focusHint())
  })

  it('measures a hidden first frame before making a header hint visible below its target', () => {
    anchor = new DOMRect(560, 12, 32, 32)
    const hint = focusHint()
    expect(measuredWhileHidden).toBe(true)
    expect(hint).toHaveAttribute('data-side', 'bottom')
    expect(Number.parseFloat(hint.style.top)).toBeGreaterThanOrEqual(anchor.bottom)
    expectInsideViewport(hint)
  })

  it('constrains long unbroken hints and remeasures changed content', () => {
    vi.stubGlobal('innerWidth', 240)
    vi.stubGlobal('innerHeight', 180)
    anchor = new DOMRect(205, 12, 32, 32)
    tooltip = new DOMRect(0, 0, 224, 64)
    const { rerender } = render(<Tooltip content={'ДлиннаяПодсказка'.repeat(20)}><button type="button">Действие</button></Tooltip>)
    act(() => screen.getByRole('button', { name: 'Действие' }).focus())
    const hint = screen.getByRole('tooltip')
    expect(hint.style.maxWidth).toBe('min(16rem, 224px)')
    expect(hint.style.overflowWrap).toBe('anywhere')
    expect(hint.style.pointerEvents).toBe('none')
    expectInsideViewport(hint)
    tooltip = new DOMRect(0, 0, 80, 24)
    rerender(<Tooltip content="Короткая"><button type="button">Действие</button></Tooltip>)
    expect(hint).toHaveTextContent('Короткая')
    expectInsideViewport(hint)
  })

  it('clamps to the viewport when neither vertical side has enough room', () => {
    vi.stubGlobal('innerHeight', 100)
    anchor = new DOMRect(280, 40, 32, 24)
    tooltip = new DOMRect(0, 0, 120, 80)
    expectInsideViewport(focusHint())
  })

  it('uses the visible client area instead of placing a wide hint under viewport scrollbars', () => {
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(583)
    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(283)
    anchor = new DOMRect(550, 12, 32, 32)
    tooltip = new DOMRect(0, 0, 256, 64)
    const hint = focusHint('top', 'ДлиннаяНепрерывнаяПодсказка'.repeat(20))
    expect(Number.parseFloat(hint.style.left) + tooltip.width).toBeLessThanOrEqual(583 - 8)
    expect(Number.parseFloat(hint.style.top) + tooltip.height).toBeLessThanOrEqual(283 - 8)
    expect(hint.style.maxWidth).toBe('min(16rem, 567px)')
    expect(hint.style.maxHeight).toBe('267px')
    expect(hint).toHaveAttribute('data-side', 'bottom')
  })

  it.each(['scroll', 'resize'])('closes on %s instead of leaving a stale position', event => {
    focusHint()
    fireEvent(window, new Event(event))
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('cancels a delayed hint when the pointer leaves', () => {
    render(<Tooltip content="Не показывать"><button type="button">Действие</button></Tooltip>)
    const button = screen.getByRole('button', { name: 'Действие' })
    fireEvent.pointerEnter(button)
    fireEvent.pointerLeave(button)
    act(() => vi.advanceTimersByTime(350))
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('keeps disabled-target explanations keyboard reachable and dismissible', () => {
    render(<Tooltip content="Нет доступа" disabledTarget targetLabel="Недоступное действие"><button type="button" disabled>Действие</button></Tooltip>)
    const wrapper = screen.getByLabelText('Недоступное действие')
    expect(wrapper).toHaveAttribute('tabindex', '0')
    act(() => wrapper.focus())
    const hint = screen.getByRole('tooltip')
    expect(wrapper).toHaveAttribute('aria-describedby', hint.id)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    expect(wrapper).not.toHaveAttribute('aria-describedby')
  })

  it('does not open a disabled tooltip or retain its timer after unmount', () => {
    const { rerender, unmount } = render(<Tooltip content="Отключено" disabled><button type="button">Действие</button></Tooltip>)
    const button = screen.getByRole('button', { name: 'Действие' })
    act(() => button.focus())
    fireEvent.pointerEnter(button)
    act(() => vi.advanceTimersByTime(350))
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    rerender(<Tooltip content="Ожидание"><button type="button">Действие</button></Tooltip>)
    fireEvent.pointerEnter(button)
    unmount()
    act(() => vi.advanceTimersByTime(350))
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })
})

it.each(['anchor', 'elsewhere'] as const)('dismisses an open tooltip on pointerdown %s', (target) => {
  render(
    <>
      <Tooltip content="Settings"><button type="button">Settings trigger</button></Tooltip>
      <button type="button" onPointerDown={(event) => event.stopPropagation()}>Account trigger</button>
    </>,
  )
  const anchor = screen.getByRole('button', { name: 'Settings trigger' })
  act(() => anchor.focus())
  expect(screen.getByRole('tooltip')).toBeVisible()

  fireEvent.pointerDown(target === 'anchor' ? anchor : screen.getByRole('button', { name: 'Account trigger' }))

  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
})

it('stays closed when a pointer press focuses the anchor, and still opens for keyboard focus', () => {
  render(<Tooltip content="Settings" delay={0}><button type="button">Settings trigger</button></Tooltip>)
  const anchor = screen.getByRole('button', { name: 'Settings trigger' })
  fireEvent.pointerEnter(anchor)
  expect(screen.getByRole('tooltip')).toBeVisible()

  fireEvent.pointerDown(anchor)
  act(() => anchor.focus())
  fireEvent.pointerUp(anchor)
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

  act(() => anchor.blur())
  fireEvent.keyDown(window, { key: 'Tab' })
  act(() => anchor.focus())
  expect(screen.getByRole('tooltip')).toBeVisible()
})

it.each([['Drawer', Drawer], ['Dialog', Dialog]] as const)(
  'suppresses mouse-driven autofocus in %s mounted after the pointer event',
  (name, Modal) => {
    const surface = (open: boolean) => <>
      <button type="button">Open details</button>
      <Modal open={open} title={name} onClose={() => {}}>
        <Tooltip content="Copy path" delay={0}><button type="button">Copy</button></Tooltip>
        <button type="button">Next</button>
      </Modal>
    </>
    const { rerender } = render(surface(false))
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Open details' }))
    rerender(surface(true))
    const panel = within(screen.getByRole('dialog', { name }))
    const copy = panel.getByRole('button', { name: 'Copy' })
    expect(copy).toHaveFocus()
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    fireEvent.pointerEnter(copy)
    expect(panel.getByRole('tooltip')).toHaveTextContent('Copy path')
    fireEvent.pointerLeave(copy)

    act(() => panel.getByRole('button', { name: 'Next' }).focus())
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true })
    act(() => copy.focus())
    expect(panel.getByRole('tooltip')).toHaveTextContent('Copy path')
  },
)

it('uses a separate landmark and associates the visible tooltip with its control', () => {
  render(
    <main>
      <Tooltip content="UTC">
        {description => <button {...description}>Timestamp</button>}
      </Tooltip>
    </main>,
  )
  const trigger = screen.getByRole('button', { name: 'Timestamp' })
  act(() => trigger.focus())
  const tooltip = screen.getByRole('tooltip')
  expect(screen.getByRole('region', { name: 'Всплывающие элементы' })).toContainElement(tooltip)
  expect(screen.getByRole('main')).not.toContainElement(tooltip)
  expect(trigger).toHaveAccessibleDescription('UTC')
})

it('uses an explicit outside container nested within a landmark', () => {
  const getContainer = vi.fn(() => document.getElementById('local-host'))
  render(
    <>
      <header className="space-y-4 border-b">
        <Tooltip content="UTC" getContainer={getContainer}>
          <button type="button">Timestamp</button>
        </Tooltip>
        <p>Below</p>
      </header>
      <div role="region" aria-label="Custom overlays">
        <div id="local-host" dir="rtl" />
      </div>
    </>,
  )
  const header = screen.getByRole('banner')
  const children = [...header.children]
  expect(getContainer).not.toHaveBeenCalled()
  act(() => screen.getByRole('button', { name: 'Timestamp' }).focus())
  const tooltip = screen.getByRole('tooltip')
  expect(tooltip.parentElement).toBe(document.getElementById('local-host'))
  expect(tooltip.closest('[dir]')).toHaveAttribute('dir', 'rtl')
  expect([...header.children]).toEqual(children)
  expect(screen.queryByRole('region', { name: 'Всплывающие элементы' })).not.toBeInTheDocument()
})

it.each(['missing', 'disconnected', 'header'] as const)('uses the default landmark for a %s requested container', kind => {
  const getContainer = () => {
    if (kind === 'header') return document.querySelector<HTMLElement>('header')
    return kind === 'disconnected' ? document.createElement('div') : null
  }
  render(
    <header>
      <Tooltip content="UTC" getContainer={getContainer}>
        <button type="button">Timestamp</button>
      </Tooltip>
    </header>,
  )
  act(() => screen.getByRole('button', { name: 'Timestamp' }).focus())
  expect(screen.getByRole('region', { name: 'Всплывающие элементы' })).toContainElement(screen.getByRole('tooltip'))
  expect(screen.getByRole('banner').childElementCount).toBe(1)
})

it('keeps a modal tooltip out of an explicit header container', () => {
  const { container } = render(
    <div data-slot="dialog-content">
      <header>
        <Tooltip content="UTC" getContainer={() => container.querySelector('header')}>
          <button type="button">Timestamp</button>
        </Tooltip>
      </header>
    </div>,
  )
  act(() => screen.getByRole('button', { name: 'Timestamp' }).focus())
  expect(screen.getByRole('tooltip').parentElement).toBe(container.firstElementChild)
  expect(container.querySelector('header')?.childElementCount).toBe(1)
})
