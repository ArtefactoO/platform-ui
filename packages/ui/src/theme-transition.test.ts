import { readFileSync } from 'node:fs'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createElement, Fragment } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AccountMenu } from './account-menu'
import { DataTable } from './data-table'
import { Select } from './select'
import { Tabs } from './tabs'
import { TagInput } from './tag-input'
import { runThemeTransition } from './theme'

const root = document.documentElement
const clip = '--ui-theme-vt-clip'

function mockTransition(runUpdate = true, settleOnSkip = true) {
  let finish!: () => void
  let ready!: () => void
  let rejectReady!: (error: Error) => void
  const finished = new Promise<void>(resolve => { finish = resolve })
  const readiness = new Promise<void>((resolve, reject) => {
    ready = resolve
    rejectReady = reject
  })
  const skipTransition = vi.fn(() => { if (settleOnSkip) finish() })
  const start = vi.fn((update: () => void) => {
    if (runUpdate) update()
    return { ready: readiness, finished, skipTransition }
  })
  installTransition(start)
  return { start, ready, rejectReady, finish, skipTransition }
}

function installTransition(start: (update: () => void) => unknown) {
  Object.defineProperty(document, 'startViewTransition', { value: start, configurable: true })
}

function expectClean() {
  expect(root).not.toHaveAttribute('data-ui-theme-transition')
  expect(root.style.getPropertyValue(clip)).toBe('')
  expect(document.querySelector('.ui-theme-creep-canvas')).toBeNull()
}

let stroke: ReturnType<typeof vi.fn>
let frame: FrameRequestCallback
let progress: number
const animate = vi.fn<(frames: Keyframe[], options: KeyframeAnimationOptions) => unknown>()
const hitTest = vi.fn<(x: number, y: number) => Element | null>()

beforeEach(() => {
  hitTest.mockReset()
  progress = 0
  animate.mockReset().mockReturnValue({
    cancel: vi.fn(),
    effect: { getComputedTiming: () => ({ progress }) },
  })
  Object.defineProperty(root, 'animate', { value: animate, configurable: true })
  Object.defineProperty(document, 'elementFromPoint', { value: hitTest, configurable: true })
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
  vi.stubGlobal('Path2D', class {
    moveTo() {}
    lineTo() {}
  })
  stroke = vi.fn()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    clearRect: vi.fn(),
    stroke,
  } as unknown as CanvasRenderingContext2D)
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
    frame = callback
    return 17
  })
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
})

afterEach(async () => {
  window.dispatchEvent(new Event('resize'))
  await Promise.resolve()
  await Promise.resolve()
  Reflect.deleteProperty(root, 'animate')
  window.dispatchEvent(new Event('blur'))
  vi.useRealTimers()
  delete root.dataset.motion
  Reflect.deleteProperty(document, 'startViewTransition')
  Reflect.deleteProperty(document, 'elementFromPoint')
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('opts the root into capture only while the theme transition is active', async () => {
  const css = readFileSync('packages/ui/src/styles.css', 'utf8')
  const capture = ':root[data-ui-theme-transition]'
  expect(css).toMatch(/:root\[data-ui-theme-transition\]\s*\{\s*view-transition-name:\s*root;/)
  expect(root.matches(capture)).toBe(false)
  const { finish } = mockTransition()
  runThemeTransition(vi.fn())
  expect(root.matches(capture)).toBe(true)
  finish()
  await Promise.resolve()
  expect(root.matches(capture)).toBe(false)
})

it('applies synchronously without View Transitions', () => {
  const apply = vi.fn()
  runThemeTransition(apply)
  expect(apply).toHaveBeenCalledOnce()
  expectClean()
})

it('applies synchronously without a document', () => {
  const apply = vi.fn()
  vi.stubGlobal('document', undefined)
  try {
    runThemeTransition(apply)
    expect(apply).toHaveBeenCalledOnce()
  } finally {
    vi.unstubAllGlobals()
  }
})

it('skips the animation for reduced motion even when the API is present', () => {
  const apply = vi.fn()
  const { start } = mockTransition()
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })))
  runThemeTransition(apply)
  expect(apply).toHaveBeenCalledOnce()
  expect(start).not.toHaveBeenCalled()
  expectClean()
})

it('lets full motion override the system and ends an in-flight transition when switched off', async () => {
  const apply = vi.fn()
  const { start, skipTransition } = mockTransition()
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })))
  root.dataset.motion = 'full'

  runThemeTransition(apply)
  expect(start).toHaveBeenCalledOnce()
  expect(document.querySelector('.ui-theme-creep-canvas')).toBeInTheDocument()

  root.dataset.motion = 'reduced'
  await waitFor(() => expect(skipTransition).toHaveBeenCalledOnce())
  expectClean()
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })))
  runThemeTransition(apply)
  expect(start).toHaveBeenCalledOnce()
  expect(apply).toHaveBeenCalledTimes(2)
  expectClean()
})

it('applies synchronously when the document is hidden', () => {
  const apply = vi.fn()
  const { start } = mockTransition()
  vi.mocked(Object.getOwnPropertyDescriptor(document, 'hidden')!.get!).mockReturnValue(true)
  runThemeTransition(apply)
  expect(apply).toHaveBeenCalledOnce()
  expect(start).not.toHaveBeenCalled()
  expectClean()
})

it('animates the snapshot for 2800 ms and paints smoke without writing root styles', async () => {
  const { ready, finish, skipTransition } = mockTransition()
  const writes = vi.spyOn(root.style, 'setProperty')
  runThemeTransition(vi.fn(), { x: 30, y: 40 })

  const canvas = document.querySelector('.ui-theme-creep-canvas')
  expect(canvas).toHaveAttribute('aria-hidden', 'true')
  expect(canvas).not.toHaveAttribute('style')

  ready()
  await Promise.resolve()
  expect(animate).toHaveBeenCalledOnce()
  const [frames, options] = animate.mock.calls[0]
  expect(options).toMatchObject({
    duration: 2800, easing: 'linear', fill: 'forwards', pseudoElement: '::view-transition-new(root)',
  })
  expect(frames[0].clipPath).toMatch(/^path\("M/)
  expect(frames.at(-1)?.clipPath).not.toBe(frames[0].clipPath)
  expect(stroke).toHaveBeenCalledTimes(3)
  progress = 0.4
  frame(1100)
  expect(stroke).toHaveBeenCalledTimes(6)

  progress = 1
  frame(2800)
  finish()
  await Promise.resolve()
  expect(writes).not.toHaveBeenCalled()
  expect(skipTransition).not.toHaveBeenCalled()
  expectClean()
})

it.each(['account-menu-content', 'custom-theme-editor', 'account-trigger', 'setup-preferences'])(
  'keeps the transition alive for pointerdown inside %s',
  async slot => {
    const { ready, skipTransition } = mockTransition()
    runThemeTransition(vi.fn())
    ready()
    await Promise.resolve()

    const control = document.createElement('button')
    control.dataset.slot = slot
    const child = control.appendChild(document.createElement('span'))
    document.body.append(control)
    try {
      child.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      expect(skipTransition).not.toHaveBeenCalled()
      expect(root).toHaveAttribute('data-ui-theme-transition')
    } finally {
      control.remove()
    }
  },
)

it.each([
  ['visibilitychange when hidden', () => {
    vi.mocked(Object.getOwnPropertyDescriptor(document, 'hidden')!.get!).mockReturnValue(true)
    document.dispatchEvent(new Event('visibilitychange'))
  }],
  ['keydown', () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }))],
  ['pointerdown outside the menu', () => document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))],
  ['resize', () => window.dispatchEvent(new Event('resize'))],
] as const)('ends and detaches listeners on %s', async (_name, interrupt) => {
  const { ready, skipTransition } = mockTransition()
  runThemeTransition(vi.fn())
  ready()
  await Promise.resolve()

  interrupt()
  interrupt()
  expect(skipTransition).toHaveBeenCalledOnce()
  expect(window.cancelAnimationFrame).toHaveBeenCalledWith(17)
  expectClean()
})

it('cleans up after the browser finishes or rejects its snapshots', async () => {
  const first = mockTransition()
  runThemeTransition(vi.fn())
  first.finish()
  await Promise.resolve()
  expectClean()

  const second = mockTransition()
  runThemeTransition(vi.fn())
  second.rejectReady(new Error('Snapshots unavailable'))
  await Promise.resolve()
  await Promise.resolve()
  expectClean()
})

it('waits for skipped snapshots before starting the latest of five rapid requests', async () => {
  const order: number[] = []
  const first = mockTransition(false, false)
  runThemeTransition(() => order.push(1), { x: 30, y: 40 })
  const oldCanvas = document.querySelector('canvas')
  const last = mockTransition()

  for (const index of [2, 3, 4, 5]) {
    runThemeTransition(() => order.push(index), { x: 120, y: 135 })
  }
  expect(first.skipTransition).toHaveBeenCalledOnce()
  expect(last.start).not.toHaveBeenCalled()
  expect(order).toEqual([1])
  expect(oldCanvas?.isConnected).toBe(false)

  first.start.mock.calls[0][0]()
  first.rejectReady(new DOMException('Skipped', 'AbortError'))
  first.finish()
  await waitFor(() => expect(last.start).toHaveBeenCalledOnce())
  expect(order).toEqual([1, 5])
  expect(document.querySelectorAll('canvas')).toHaveLength(1)

  last.ready()
  await Promise.resolve()
  expect(animate).toHaveBeenCalledOnce()
})

it('bounds the wait for a skipped transition that never settles', async () => {
  vi.useFakeTimers()
  mockTransition(true, false)
  runThemeTransition(vi.fn())
  const { start } = mockTransition()
  runThemeTransition(vi.fn())
  expect(start).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(50)
  expect(start).toHaveBeenCalledOnce()
})

function pointer(target: EventTarget, type: string, init?: PointerEventInit) {
  target.dispatchEvent(new PointerEvent(type, {
    bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, clientX: 30, clientY: 40, ...init,
  }))
}

function click(target: EventTarget) {
  return target.dispatchEvent(new MouseEvent('click', {
    bubbles: true, cancelable: true, detail: 1, clientX: 30, clientY: 40,
  }))
}

it('checks the live theme control before replaying a retargeted press', async () => {
  const first = mockTransition(true, false)
  const menu = document.body.appendChild(document.createElement('div'))
  menu.dataset.slot = 'setup-preferences'
  const button = menu.appendChild(document.createElement('button'))
  const child = button.appendChild(document.createElement('span'))
  const apply = vi.fn()
  button.addEventListener('click', () => runThemeTransition(apply))
  hitTest.mockReturnValue(child)
  try {
    runThemeTransition(vi.fn())
    pointer(root, 'pointerdown')
    expect(hitTest).toHaveBeenCalledWith(30, 40)
    expect(first.skipTransition).not.toHaveBeenCalled()
    pointer(child, 'pointerup')

    const second = mockTransition()
    expect(click(root)).toBe(false)
    expect(first.skipTransition).toHaveBeenCalledOnce()
    expect(second.start).not.toHaveBeenCalled()
    first.finish()
    await waitFor(() => expect(second.start).toHaveBeenCalledOnce())
    expect(apply).toHaveBeenCalledOnce()
  } finally {
    first.finish()
    menu.remove()
  }
})

it.each(['html', 'body'])('replays a click targeted at %s on the common ancestor only once', tag => {
  const pageTarget = tag === 'html' ? root : document.body
  const { skipTransition } = mockTransition()
  const button = document.body.appendChild(document.createElement('button'))
  const child = button.appendChild(document.createElement('span'))
  hitTest.mockReturnValue(button)
  const hits = vi.fn<(event: MouseEvent) => void>()
  button.addEventListener('click', hits)
  try {
    runThemeTransition(vi.fn())
    pointer(pageTarget, 'pointerdown')
    expect(skipTransition).toHaveBeenCalledOnce()
    expectClean()

    pointer(child, 'pointerup')
    expect(click(pageTarget)).toBe(false)
    expect(hits).toHaveBeenCalledOnce()
    expect(hits.mock.calls[0][0]).toMatchObject({
      target: button, clientX: 30, clientY: 40, button: 0, detail: 1, composed: true,
    })
    expect(button).toHaveFocus()
    expect(click(pageTarget)).toBe(true)
    expect(hits).toHaveBeenCalledOnce()
  } finally {
    button.remove()
  }
})

it('keeps an already delivered native click and clears the pending recovery', () => {
  mockTransition()
  const button = document.body.appendChild(document.createElement('button'))
  hitTest.mockReturnValue(button)
  const hits = vi.fn()
  button.addEventListener('click', hits)
  try {
    runThemeTransition(vi.fn())
    pointer(root, 'pointerdown')
    pointer(button, 'pointerup')
    expect(click(button)).toBe(true)
    expect(click(root)).toBe(true)
    expect(hits).toHaveBeenCalledOnce()
  } finally {
    button.remove()
  }
})

it.each(['movement', 'different pointer', 'cancel', 'blur', 'timeout', 'disabled', 'removed'])(
  'discards a pending recovery after %s',
  reason => {
    vi.useFakeTimers()
    mockTransition()
    const button = document.body.appendChild(document.createElement('button'))
    hitTest.mockReturnValue(button)
    const hits = vi.fn()
    button.addEventListener('click', hits)
    try {
      runThemeTransition(vi.fn())
      pointer(root, 'pointerdown')
      if (reason === 'cancel') pointer(root, 'pointercancel')
      if (reason === 'blur') window.dispatchEvent(new Event('blur'))
      if (reason === 'timeout') vi.advanceTimersByTime(1501)
      pointer(button, 'pointerup', {
        clientX: reason === 'movement' ? 47 : 30,
        pointerId: reason === 'different pointer' ? 2 : 1,
      })
      if (reason === 'disabled') button.disabled = true
      if (reason === 'removed') button.remove()
      expect(click(root)).toBe(true)
      expect(hits).not.toHaveBeenCalled()
      expectClean()
    } finally {
      button.remove()
    }
  },
)

it('leaves a pointerdown on a page target alone after clearing the transition', () => {
  const { skipTransition } = mockTransition()
  const button = document.body.appendChild(document.createElement('button'))
  const hits = vi.fn()
  button.addEventListener('click', hits)
  hitTest.mockImplementation(() => {
    return document.body
  })
  const original = vi.fn()
  document.body.addEventListener('pointerdown', original, { once: true })
  try {
    runThemeTransition(vi.fn())
    pointer(document.body, 'pointerdown')
    expect(skipTransition).toHaveBeenCalledOnce()
    expect(original).toHaveBeenCalledOnce()
    expect(original.mock.calls[0][0].defaultPrevented).toBe(false)
    pointer(button, 'pointerup', { clientX: 42 })
    expect(click(root)).toBe(true)
    expect(hits).not.toHaveBeenCalled()
    expectClean()
  } finally {
    document.body.removeEventListener('pointerdown', original)
    button.remove()
  }
})

it.each(['blank', 'other button'])('does not click a button 12px from the original %s target', origin => {
  mockTransition()
  const start = document.body.appendChild(document.createElement(origin === 'blank' ? 'div' : 'button'))
  const button = document.body.appendChild(document.createElement('button'))
  const hits = vi.fn()
  button.addEventListener('click', hits)
  hitTest.mockReturnValue(start)
  try {
    runThemeTransition(vi.fn())
    pointer(root, 'pointerdown')
    pointer(button, 'pointerup', { clientX: 42 })
    expect(click(root)).toBe(true)
    expect(hits).not.toHaveBeenCalled()
  } finally {
    start.remove()
    button.remove()
  }
})

it.each(['separate', 'coalesced'])('cancels a gesture that leaves the radius in %s moves and returns', async delivery => {
  vi.useFakeTimers()
  mockTransition()
  const button = document.body.appendChild(document.createElement('button'))
  const hits = vi.fn()
  button.addEventListener('click', hits)
  hitTest.mockReturnValue(button)
  const addListener = vi.spyOn(window, 'addEventListener')
  try {
    runThemeTransition(vi.fn())
    pointer(root, 'pointerdown')
    const options = addListener.mock.calls.find(([type]) => type === 'click')?.[2]
    const signal = typeof options === 'object' && options.signal
    const recoveryListeners = addListener.mock.calls.filter(([, , options]) =>
      typeof options === 'object' && options.signal === signal,
    )
    expect(recoveryListeners.map(([type]) => type).sort()).toEqual(
      ['blur', 'click', 'pointercancel', 'pointerdown', 'pointermove', 'pointerup', 'scroll'],
    )
    const capture = recoveryListeners.find(([type]) => type === 'pointermove')?.[2]
    expect(capture).toMatchObject({ capture: true })
    expect(capture).not.toHaveProperty('once', true)

    pointer(button, 'pointermove', { clientX: 35, buttons: 1 })
    if (delivery === 'separate') pointer(button, 'pointermove', { clientX: 90, buttons: 1 })
    else {
      const move = new PointerEvent('pointermove', { bubbles: true, pointerId: 1, clientX: 30, clientY: 40, buttons: 1 })
      Object.defineProperty(move, 'getCoalescedEvents', {
        value: () => [new PointerEvent('pointermove', { pointerId: 1, clientX: 90, clientY: 40 })],
      })
      button.dispatchEvent(move)
    }
    for (const [, , options] of recoveryListeners) expect(options).toMatchObject({ signal: { aborted: true } })
    await Promise.resolve()
    expect(vi.getTimerCount()).toBe(0)
    pointer(button, 'pointermove', { buttons: 1 })
    pointer(button, 'pointerup')
    expect(click(root)).toBe(true)
    expect(hits).not.toHaveBeenCalled()
  } finally {
    button.remove()
  }
})

it.each(['prevented pointerdown opens menu', 'aria-expanded change', 'delayed aria-expanded change'])('does not replay a click after a trigger opens on %s', reason => {
  const { skipTransition } = mockTransition()
  const trigger = document.body.appendChild(document.createElement('button'))
  const content = document.body.appendChild(document.createElement('div'))
  content.tabIndex = -1
  let opens = 0
  trigger.setAttribute('aria-expanded', 'false')
  trigger.addEventListener('pointerdown', event => {
    expect(skipTransition).toHaveBeenCalledOnce()
    opens++
    expect(event).toMatchObject({
      pointerId: 1, pointerType: 'mouse', isPrimary: true, buttons: 1,
      clientX: 30, clientY: 40, composed: true, cancelable: true,
    })
    if (reason === 'prevented pointerdown opens menu') event.preventDefault()
    if (reason !== 'delayed aria-expanded change') trigger.setAttribute('aria-expanded', 'true')
    content.focus()
  })
  const hits = vi.fn()
  trigger.addEventListener('click', hits)
  hitTest.mockReturnValue(trigger)
  try {
    runThemeTransition(vi.fn())
    pointer(root, 'pointerdown', { pointerType: 'mouse', buttons: 1 })
    expect(opens).toBe(1)
    expect(content).toHaveFocus()
    if (reason === 'delayed aria-expanded change') trigger.setAttribute('aria-expanded', 'true')
    pointer(trigger, 'pointerup')
    expect(click(root)).toBe(true)
    expect(hits).not.toHaveBeenCalled()
    expect(content).toHaveFocus()
  } finally {
    trigger.remove()
    content.remove()
  }
})

it.each(['switch', 'plain'])('preserves the original target when moving onto a nested %s', role => {
  mockTransition()
  const parent = document.body.appendChild(document.createElement('div'))
  const child = parent.appendChild(document.createElement('div'))
  if (role === 'switch') {
    child.setAttribute('role', role)
    child.tabIndex = -1
  }
  hitTest.mockReturnValue(parent)
  const parentClick = vi.fn<(event: MouseEvent) => void>()
  const childClick = vi.fn()
  parent.addEventListener('click', parentClick)
  child.addEventListener('click', childClick)
  try {
    runThemeTransition(vi.fn())
    pointer(root, 'pointerdown')
    pointer(child, 'pointerup', { clientX: 42 })
    click(root)
    expect(childClick).not.toHaveBeenCalled()
    if (role === 'switch') expect(parentClick).not.toHaveBeenCalled()
    else {
      expect(parentClick).toHaveBeenCalledOnce()
      expect(parentClick.mock.calls[0][0].target).toBe(parent)
    }
  } finally {
    parent.remove()
  }
})

it('clicks the button when the gesture starts and ends on different descendants', () => {
  mockTransition()
  const button = document.body.appendChild(document.createElement('button'))
  const first = button.appendChild(document.createElement('span'))
  const second = button.appendChild(document.createElement('span'))
  const hit = vi.fn<(event: MouseEvent) => void>()
  const childHit = vi.fn()
  button.addEventListener('click', hit)
  second.addEventListener('click', childHit)
  hitTest.mockReturnValue(first)
  try {
    runThemeTransition(vi.fn())
    pointer(root, 'pointerdown')
    pointer(second, 'pointerup', { clientX: 42 })
    click(root)
    expect(hit).toHaveBeenCalledOnce()
    expect(hit.mock.calls[0][0].target).toBe(button)
    expect(childHit).not.toHaveBeenCalled()
  } finally {
    button.remove()
  }
})

function pressThroughTransition(target: HTMLElement, pointerType = 'mouse') {
  mockTransition()
  hitTest.mockReturnValue(target)
  runThemeTransition(vi.fn())
  fireEvent.pointerDown(root, {
    pointerType, pointerId: 1, isPrimary: true, buttons: 1, clientX: 30, clientY: 40,
  })
}

function releaseThroughTransition(target: HTMLElement, pointerType = 'mouse') {
  fireEvent.pointerUp(target, { pointerType, pointerId: 1, clientX: 30, clientY: 40 })
  fireEvent.click(root, { detail: 1 })
}

it.each(['pointerdown', 'mousedown', 'touch mousedown'])('keeps focus and still delivers click after canceled %s', cancelOn => {
  const hit = vi.fn()
  const mouseDown = vi.fn()
  render(createElement(Fragment, null,
    createElement('input', { 'aria-label': 'Input' }),
    createElement('button', {
      onPointerDown: event => { if (cancelOn === 'pointerdown') event.preventDefault() },
      onMouseDown: event => { mouseDown(); if (cancelOn !== 'pointerdown') event.preventDefault() },
      onClick: hit,
    }, 'Apply'),
  ))
  const input = screen.getByRole('textbox', { name: 'Input' })
  const button = screen.getByRole('button', { name: 'Apply' })
  input.focus()
  const pointerType = cancelOn === 'touch mousedown' ? 'touch' : 'mouse'
  pressThroughTransition(button, pointerType)
  releaseThroughTransition(button, pointerType)
  expect(mouseDown).toHaveBeenCalledTimes(cancelOn === 'pointerdown' ? 0 : 1)
  expect(hit).toHaveBeenCalledOnce()
  expect(input).toHaveFocus()
})

it('selects a TagInput suggestion once and leaves the input focused', async () => {
  const change = vi.fn()
  render(createElement(TagInput, { value: [], suggestions: ['Tag'], onChange: change, 'aria-label': 'Tags' }))
  const input = screen.getByRole('combobox', { name: 'Tags' })
  act(() => input.focus())
  const option = await screen.findByRole('option', { name: 'Tag' })
  const mouseDown = vi.fn()
  option.addEventListener('mousedown', mouseDown)
  pressThroughTransition(option)
  releaseThroughTransition(option)
  expect(change).toHaveBeenCalledExactlyOnceWith(['Tag'])
  expect(mouseDown).not.toHaveBeenCalled()
  expect(input).toHaveFocus()
})

it('selects real manual Tabs at mousedown and preserves manual keyboard activation', () => {
  const change = vi.fn()
  render(createElement(Tabs, {
    label: 'Tabs', defaultValue: 'a', activationMode: 'manual', onValueChange: change,
    items: [{ value: 'a', label: 'A', content: 'Panel A' }, { value: 'b', label: 'B', content: 'Panel B' }],
  }))
  const a = screen.getByRole('tab', { name: 'A' })
  const b = screen.getByRole('tab', { name: 'B' })
  pressThroughTransition(b)
  expect(b).toHaveAttribute('aria-selected', 'true')
  releaseThroughTransition(b)
  expect(change).toHaveBeenCalledExactlyOnceWith('b')
  act(() => a.focus())
  expect(b).toHaveAttribute('aria-selected', 'true')
  fireEvent.keyDown(a, { key: 'Enter' })
  expect(a).toHaveAttribute('aria-selected', 'true')
  expect(change.mock.calls).toEqual([['b'], ['a']])
})

it('dismisses the open AccountMenu before forwarding a press to an outside Select', async () => {
  const open = vi.fn()
  render(createElement(Fragment, null,
    createElement(AccountMenu, { user: { name: 'Operator' }, defaultOpen: true, onOpenChange: open }),
    createElement(Select, { options: [{ value: 'one', label: 'One' }], 'aria-label': 'External Select' }),
  ))
  const account = screen.getByRole('button', { name: /Operator/ })
  const select = screen.getByRole('combobox', { name: 'External Select' })
  const pointerCapture = Object.assign(select, { hasPointerCapture: () => false })
  const observed = vi.fn(() => expect(account).toHaveAttribute('aria-expanded', 'false'))
  pointerCapture.addEventListener('pointerdown', observed, { once: true })
  expect(account).toHaveAttribute('aria-expanded', 'true')
  pressThroughTransition(pointerCapture)
  expect(observed).toHaveBeenCalledOnce()
  expect(open).toHaveBeenCalledExactlyOnceWith(false)
  const option = await screen.findByRole('option', { name: 'One' })
  await waitFor(() => expect(option).toHaveFocus())
})

it('delivers one mousedown, mouseup and click to a button in order', () => {
  const calls: string[] = []
  render(createElement('button', {
    onMouseDown: () => calls.push('down'),
    onMouseUp: () => calls.push('up'),
    onClick: () => calls.push('click'),
  }, 'Apply'))
  const button = screen.getByRole('button', { name: 'Apply' })
  pressThroughTransition(button)
  expect(calls).toEqual(['down'])
  releaseThroughTransition(button)
  expect(calls).toEqual(['down', 'up', 'click'])
})

it.each(['release', 'cancel', 'blur', 'new down', 'lost buttons'] as const)(
  'pairs mousedown with a single mouseup after %s even when click recovery expired',
  end => {
    vi.useFakeTimers()
    render(createElement('button', null, 'Apply'))
    const button = screen.getByRole('button', { name: 'Apply' })
    const events = vi.fn<(event: MouseEvent) => void>()
    const addListener = vi.spyOn(window, 'addEventListener')
    for (const type of ['mousedown', 'mousemove', 'mouseup'] as const) button.addEventListener(type, events)
    pressThroughTransition(button)
    const tracker = addListener.mock.calls.find(([type]) => type === 'pointermove')?.[2]
    fireEvent.pointerMove(button, { pointerId: 1, clientX: 35, clientY: 40, buttons: 1 })
    act(() => vi.advanceTimersByTime(1800))
    fireEvent.pointerMove(button, { pointerId: 1, clientX: 85, clientY: 40, buttons: 1 })
    expect(tracker).toMatchObject({ signal: { aborted: false } })

    if (end === 'release') fireEvent.pointerUp(button, { pointerId: 1, clientX: 85, clientY: 40 })
    if (end === 'cancel') fireEvent.pointerCancel(button, { pointerId: 1 })
    if (end === 'blur') fireEvent.blur(window)
    if (end === 'new down') fireEvent.pointerDown(button, { pointerId: 2 })
    if (end === 'lost buttons') fireEvent.pointerMove(button, { pointerId: 1, clientX: 85, clientY: 40, buttons: 0 })
    fireEvent.pointerUp(button, { pointerId: 1 })

    expect(tracker).toMatchObject({ signal: { aborted: true } })
    expect(events.mock.calls.map(([event]) => [event.type, event.clientX, event.buttons])).toEqual([
      ['mousedown', 30, 1], ['mousemove', 35, 1], ['mousemove', 85, 1], ['mouseup', 85, 0],
    ])
  },
)

type ResizeRow = { id: string; label: string }

it.each([0, 60])('finishes DataTable resizing after moving %i px', delta => {
  const key = 'platform-ui:table:transition-resize'
  localStorage.removeItem(key)
  try {
    render(createElement(DataTable<ResizeRow>, {
      label: 'Rows', rows: [{ id: 'one', label: 'First' }], getRowId: row => row.id,
      columns: [{ accessorKey: 'id', header: 'ID', size: 160 }, { accessorKey: 'label', header: 'Label', size: 160 }],
      persistKey: 'transition-resize', enableColumnResizing: true,
    }))
    const handle = screen.getByRole('separator', { name: /ID/ })
    pressThroughTransition(handle)
    if (delta) fireEvent.pointerMove(document.body, { pointerId: 1, clientX: 30 + delta, clientY: 40, buttons: 1 })
    fireEvent.pointerUp(delta ? document.body : handle, { pointerId: 1, clientX: 30 + delta, clientY: 40 })
    expect(handle).toHaveAttribute('aria-valuenow', String(160 + delta))
    const saved = localStorage.getItem(key)
    fireEvent.mouseMove(document.body, { clientX: 130, buttons: 1 })
    fireEvent.mouseUp(document.body, { clientX: 130 })
    expect(handle).toHaveAttribute('aria-valuenow', String(160 + delta))
    expect(localStorage.getItem(key)).toBe(saved)
  } finally {
    localStorage.removeItem(key)
  }
})

it.each(['tap', 'native tap click', 'cancel', 'scroll'])('replays compatibility events for manual Tabs after touch %s', outcome => {
  const change = vi.fn()
  render(createElement(Tabs, {
    label: 'Tabs', defaultValue: 'a', activationMode: 'manual', onValueChange: change,
    items: [{ value: 'a', label: 'A', content: 'Panel A' }, { value: 'b', label: 'B', content: 'Panel B' }],
  }))
  const tab = screen.getByRole('tab', { name: 'B' })
  const events: string[] = []
  for (const type of ['mousedown', 'mouseup', 'click']) tab.addEventListener(type, () => events.push(type))
  pressThroughTransition(tab, 'touch')
  expect(events).toEqual([])
  expect(change).not.toHaveBeenCalled()
  if (outcome === 'cancel') fireEvent.pointerCancel(tab, { pointerType: 'touch', pointerId: 1 })
  if (outcome === 'scroll') fireEvent.scroll(tab)
  if (outcome === 'native tap click') {
    fireEvent.pointerUp(root, { pointerType: 'touch', pointerId: 1, clientX: 30, clientY: 40 })
    fireEvent.click(tab, { detail: 1 })
  } else releaseThroughTransition(tab, 'touch')
  if (outcome === 'tap' || outcome === 'native tap click') {
    expect(events).toEqual(['mousedown', 'mouseup', 'click'])
    expect(tab).toHaveAttribute('aria-selected', 'true')
    expect(change).toHaveBeenCalledExactlyOnceWith('b')
  } else {
    expect(events).toEqual([])
    expect(tab).toHaveAttribute('aria-selected', 'false')
    expect(change).not.toHaveBeenCalled()
  }
})
