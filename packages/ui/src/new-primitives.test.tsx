import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { useState } from 'react'
import { axe } from 'vitest-axe'
import { Field, Input } from './input'
import { Select } from './select'
import { SidebarNav } from './app-shell'
import { ThemeControls } from './theme-controls'
import { NotificationBell } from './notification-bell'
import { ToastProvider, useNotificationFeed, useToast } from './toast'

it('wires field names, required state and errors to native and Radix controls', async () => {
  const user = userEvent.setup()
  render(
    <form aria-label="Profile">
      <Field label="Name" htmlFor="full-name" hint="Use your full name" error="Name is required" required>
        <Input />
      </Field>
      <Field label="Format" hint="Choose an export format" required>
        <Select name="format" options={[{ value: 'csv', label: 'CSV' }, { value: 'json', label: 'JSON' }]} />
      </Field>
    </form>,
  )
  const name = screen.getByRole('textbox', { name: 'Name' })
  expect(name).toBeRequired()
  expect(name).toHaveAttribute('id', 'full-name')
  expect(name).toHaveAttribute('aria-invalid', 'true')
  expect(name).toHaveAccessibleDescription('Use your full name Name is required')
  const format = screen.getByRole('combobox', { name: 'Format' })
  expect(format).toHaveAccessibleDescription('Choose an export format')
  format.focus()
  await user.keyboard('{Enter}')
  const csv = await screen.findByRole('option', { name: 'CSV' })
  csv.focus()
  await user.keyboard('{Enter}')
  expect(new FormData(screen.getByRole<HTMLFormElement>('form')).get('format')).toBe('csv')
  await waitFor(() => expect(format).toHaveFocus())
})

it.each(['controlled', 'uncontrolled'] as const)('preserves native Select submission across edits in %s mode', async mode => {
  const user = userEvent.setup()
  const changed = vi.fn()
  const submits = vi.fn()
  const changes = vi.fn()
  const collision = '__platform_ui_empty__'
  const prefixed = `${collision}literal`
  function Example() {
    const [value, setValue] = useState('')
    const [includeAll, setIncludeAll] = useState(true)
    return (
      <form aria-label="Filters" onChange={event => {
        const target = event.nativeEvent.target as HTMLSelectElement
        changes(target.name, target.value)
        event.currentTarget.requestSubmit()
      }} onSubmit={event => {
        event.preventDefault()
        submits(new FormData(event.currentTarget).getAll('state'))
      }}>
        <Select name="state" required aria-label="State" placeholder="Choose state" options={[
          { label: 'Filters', options: [
            ...(includeAll ? [{ value: '', label: 'All' }] : []),
            { value: 'ready', label: 'Ready' }, { value: collision, label: 'Exact' }, { value: prefixed, label: 'Prefixed' },
          ] },
        ]} {...(mode === 'controlled' ? { value } : { defaultValue: '' })} onValueChange={next => {
          changed(next)
          setValue(next)
        }} />
        <button type="button" onClick={() => setIncludeAll(current => !current)}>Toggle All</button>
        <button type="submit">Submit</button>
        <button type="reset">Reset</button>
      </form>
    )
  }
  render(<Example />)
  const trigger = screen.getByRole('combobox', { name: 'State' })
  const form = screen.getByRole<HTMLFormElement>('form', { name: 'Filters' })
  const toggle = screen.getByRole('button', { name: 'Toggle All' })
  const expectSelection = (label: string, value: string, valid: boolean) => {
    expect(trigger).toHaveTextContent(label)
    expect(new FormData(form).getAll('state')).toEqual([value])
    expect(form.checkValidity()).toBe(valid)
  }
  const choose = async (label: string, key = '{Enter}') => {
    trigger.focus()
    await user.keyboard('{Enter}')
    const option = await screen.findByRole('option', { name: label })
    option.focus()
    await user.keyboard(key)
    await waitFor(() => expect(trigger).toHaveFocus())
  }

  expectSelection('All', '', true)
  await user.click(toggle)
  expectSelection('Choose state', '', false)
  await user.click(toggle)
  expectSelection('All', '', true)
  expect(changed).not.toHaveBeenCalled()

  await choose('Ready')
  expectSelection('Ready', 'ready', true)
  await choose('Exact')
  await choose('Prefixed')
  await user.click(toggle)
  expectSelection('Prefixed', prefixed, true)
  await user.click(toggle)
  expectSelection('Prefixed', prefixed, true)
  await choose('All', ' ')
  expectSelection('All', '', true)
  expect(changes.mock.calls).toEqual(['ready', collision, prefixed, ''].map(next => ['state', next]))
  expect(changed.mock.calls).toEqual(['ready', collision, prefixed, ''].map(next => [next]))
  expect(submits.mock.calls).toEqual(['ready', collision, prefixed, ''].map(next => [[next]]))

  await user.click(screen.getByRole('button', { name: 'Submit' }))
  expect(submits).toHaveBeenLastCalledWith([''])
  await choose('Ready')
  submits.mockClear()
  await user.click(screen.getByRole('button', { name: 'Reset' }))
  await waitFor(() => expectSelection('All', '', true))
  expect(submits).not.toHaveBeenCalled()
})

it.each(['accepted', 'canceled', 'stopped'])('uses the latest uncontrolled Select default on %s reset', mode => {
  const canceled = mode === 'canceled'
  const change = vi.fn()
  const valueChange = vi.fn()
  const submit = vi.fn()
  const example = (defaultValue: string) => (
    <form aria-label="Filter" onChange={change} onReset={event => {
      if (canceled) event.preventDefault()
      if (mode === 'stopped') event.stopPropagation()
    }} onSubmit={event => {
      event.preventDefault()
      submit(new FormData(event.currentTarget).getAll('kind'))
    }}>
      <Select name="kind" aria-label="Kind" required defaultValue={defaultValue} onValueChange={valueChange}
        options={[{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }]} />
      <button type="reset">Reset</button>
    </form>
  )

  vi.useFakeTimers()
  try {
    const { rerender } = render(example('a'))
    const trigger = screen.getByRole('combobox', { name: 'Kind' })
    const form = screen.getByRole<HTMLFormElement>('form', { name: 'Filter' })
    rerender(example('b'))
    expect(screen.getByRole('combobox', { name: 'Kind' })).toBe(trigger)
    expect(trigger).toHaveTextContent('Alpha')
    expect(new FormData(form).getAll('kind')).toEqual(['a'])

    fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
    act(() => vi.runOnlyPendingTimers())
    expect(trigger).toHaveTextContent(canceled ? 'Alpha' : 'Beta')
    act(() => form.requestSubmit())
    expect(submit.mock.calls).toEqual([[[canceled ? 'a' : 'b']]])
    expect(valueChange.mock.calls).toEqual(canceled ? [] : [['b']])
    expect(change).not.toHaveBeenCalled()
  } finally {
    vi.useRealTimers()
  }
})

it('preserves the Select placeholder for empty values without a matching option', () => {
  render(<Select value="" placeholder="Choose state" options={[{ value: 'ready', label: 'Ready' }]} />)
  expect(screen.getByRole('combobox')).toHaveTextContent('Choose state')
})

it('imports and applies a custom theme through keyboard-accessible controls', async () => {
  const user = userEvent.setup()
  const paletteStorageKey = 'editor-palette'
  const themeStorageKey = 'editor-theme'
  const { unmount } = render(<ThemeControls paletteStorageKey={paletteStorageKey} themeStorageKey={themeStorageKey} />)
  try {
    const palette = screen.getByRole('button', { name: 'Выбрать цветовую систему' })
    await user.click(palette)
    await user.click(screen.getByRole('menuitem', { name: 'Своя тема' }))
    const dialog = await screen.findByRole('dialog', { name: 'Своя тема' })
    expect(within(dialog).getByRole('tab', { name: 'Своя тема' })).toHaveAttribute('aria-selected', 'true')
    await user.click(within(dialog).getByRole('button', { name: 'Импорт строки темы' }))
    await user.type(within(dialog).getByRole('textbox', { name: 'Строка темы' }), 'pui1:#38b88d:1')
    await user.click(within(dialog).getByRole('button', { name: 'Импортировать' }))
    expect(within(dialog).getByRole('switch', { name: 'Тонировать поверхности' })).toBeChecked()
    await user.click(within(dialog).getByRole('button', { name: 'Применить тему' }))
    expect(document.documentElement.dataset.palette).toBe('custom')
    expect(localStorage.getItem(`${paletteStorageKey}:custom`)).toBe('pui1:#38b88d:1')
    await waitFor(() => expect(palette).toHaveFocus())
    await user.click(palette)
    await user.click(screen.getByRole('menuitemradio', { name: 'Cobalt' }))
    await user.click(palette)
    await user.click(screen.getByRole('menuitem', { name: 'Своя тема' }))
    const reopened = await screen.findByRole('dialog', { name: 'Своя тема' })
    await user.click(within(reopened).getByRole('button', { name: '#38B88D с тонированием' }))
    expect(localStorage.getItem(paletteStorageKey)).toBe('custom')
    await waitFor(() => expect(palette).toHaveFocus())
  } finally {
    unmount()
    for (const key of [paletteStorageKey, themeStorageKey, `${themeStorageKey}-contrast`, `${paletteStorageKey}:custom`, `${paletteStorageKey}:custom:recent`]) localStorage.removeItem(key)
    const root = document.documentElement
    root.removeAttribute('style')
    delete root.dataset.contrast
    delete root.dataset.palette
    delete root.dataset.theme
    delete root.dataset.themePreference
    delete root.dataset.customTheme
  }
})

it('keeps the bell action after closing the toast and restores focus after clearing', async () => {
  const inspect = vi.fn()
  function App() {
    const toast = useToast()
    return <>
      <button onClick={() => {
        toast.show({ title: 'Ongoing', duration: 0, action: { label: 'Inspect', keepOpen: true, onAct: inspect } })
        toast.show({ title: 'Event' })
      }}>Send</button>
      <NotificationBell />
    </>
  }

  render(<ToastProvider keepHistory><App /></ToastProvider>)
  fireEvent.click(screen.getByRole('button', { name: 'Send' }))
  for (const dismiss of screen.getAllByRole('button', { name: 'Закрыть уведомление' })) fireEvent.click(dismiss)
  await waitFor(() => expect(screen.queryByText('Event')).not.toBeInTheDocument())
  fireEvent.click(screen.getByRole('button', { name: 'Уведомления' }))
  const panel = within(screen.getByRole('dialog', { name: 'Уведомления' }))
  expect(panel.getByText('Event')).toBeVisible()
  fireEvent.click(panel.getByRole('button', { name: 'Inspect' }))
  expect(inspect).toHaveBeenCalledOnce()

  const clear = panel.getByRole('button', { name: 'Очистить уведомления' })
  act(() => clear.focus())
  expect(clear).toHaveFocus()
  fireEvent.click(clear)
  expect(panel.queryByText('Event')).not.toBeInTheDocument()
  expect(clear).not.toBeInTheDocument()
  expect(panel.getByText('Ongoing')).toBeVisible()
  await waitFor(() => expect(panel.getByRole('heading', { name: 'Уведомления' })).toHaveFocus())
  fireEvent.click(panel.getByRole('button', { name: 'Inspect' }))
  expect(inspect).toHaveBeenCalledTimes(2)
})

it.each(['neighbor', 'single', 'outside'])('handles external dismissal with focus in the %s scenario', async scenario => {
  const user = userEvent.setup()
  const inspect = vi.fn()
  function App() {
    const toast = useToast()
    return <>
      <button onClick={() => {
        if (scenario === 'neighbor') toast.show({ title: 'Event' })
        toast.show({ id: 'run', title: 'Running', duration: null, action: { label: 'Inspect', keepOpen: true, onAct: inspect } })
      }}>Send</button>
      <button onClick={() => toast.dismiss('run')}>Finish</button>
      <input aria-label="External input" />
      <NotificationBell />
    </>
  }

  render(<ToastProvider keepHistory><App /></ToastProvider>)
  fireEvent.click(screen.getByRole('button', { name: 'Send' }))
  for (const dismiss of screen.getAllByRole('button', { name: 'Закрыть уведомление' })) fireEvent.click(dismiss)
  await waitFor(() => expect(screen.queryByText('Running')).not.toBeInTheDocument())

  const bell = screen.getByRole('button', { name: 'Уведомления' })
  act(() => bell.focus())
  await user.keyboard('{Enter}')
  const feed = screen.getByRole('dialog', { name: 'Уведомления' })
  const panel = within(feed)
  const details = panel.getByRole('button', { name: 'Inspect' })
  if (scenario === 'neighbor') await user.tab()
  expect(details).toHaveFocus()

  const outside = screen.getByRole('textbox', { name: 'External input' })
  if (scenario === 'outside') act(() => outside.focus())
  fireEvent.click(screen.getByRole('button', { name: 'Finish' }))
  expect(details).not.toBeInTheDocument()
  expect(inspect).not.toHaveBeenCalled()

  if (scenario === 'outside') {
    await act(async () => { await new Promise(resolve => requestAnimationFrame(resolve)) })
    expect(outside).toHaveFocus()
    await user.click(bell)
    expect(screen.getByRole('dialog', { name: 'Уведомления' })).toHaveTextContent('Running')
    return
  }

  const heading = panel.getByRole('heading', { name: 'Уведомления' })
  await waitFor(() => expect(heading).toHaveFocus())
  if (scenario === 'neighbor') {
    expect(panel.getByText('Event')).toBeVisible()
    await user.tab()
    expect(panel.getByRole('button', { name: 'Очистить уведомления' })).toHaveFocus()
  } else {
    expect(panel.getByRole('listitem')).toHaveTextContent('Running')
  }
  await user.keyboard('{Escape}')
  await waitFor(() => expect(feed).not.toBeInTheDocument())
  await waitFor(() => expect(bell).toHaveFocus())
})

it.each([false, true])('counts expiration only when the bell has not been opened (open before expiry: %s)', openBeforeExpiry => {
  vi.useFakeTimers()
  try {
    let toast!: ReturnType<typeof useToast>
    let feed!: ReturnType<typeof useNotificationFeed>
    function App() {
      toast = useToast()
      feed = useNotificationFeed()
      return <NotificationBell />
    }

    render(<ToastProvider keepHistory><App /></ToastProvider>)
    act(() => { toast.show({ title: 'Event', duration: 100 }) })
    const bell = screen.getByRole('button', { name: 'Уведомления' })
    expect(feed.entries).toMatchObject([{ title: 'Event', read: false }])
    expect(feed.unreadCount).toBe(0)

    if (openBeforeExpiry) {
      fireEvent.click(bell)
      expect(feed.entries).toMatchObject([{ title: 'Event', read: true }])
      fireEvent.click(bell)
    }
    act(() => vi.advanceTimersByTime(100))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(bell).toHaveAccessibleName(openBeforeExpiry ? 'Уведомления' : 'Уведомления: непрочитанных 1')
    expect(feed.unreadCount).toBe(openBeforeExpiry ? 0 : 1)
    fireEvent.click(bell)
    expect(screen.getByRole('dialog', { name: 'Уведомления' })).toHaveTextContent('Event')
    expect(bell).toHaveAccessibleName('Уведомления')
    expect(feed.entries).toMatchObject([{ title: 'Event', read: true }])
    expect(feed.unreadCount).toBe(0)
  } finally {
    vi.useRealTimers()
  }
})
