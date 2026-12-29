import { useState } from 'react'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { BulkActionBar } from './bulk-action-bar'
import { DropdownMenuItem, SplitButton } from './dropdown-menu'
import { HotkeyRegistryProvider } from './hotkey-registry'
import { ShortcutHelpDialog } from './shortcut-help-dialog'
import { TagInput } from './tag-input'
import { useHotkeys } from './use-hotkeys'

it('normalizes, validates, removes and deduplicates controlled tags', async () => {
  function Example() {
    const [tags, setTags] = useState(['first'])
    return <TagInput aria-label="Tags" value={tags} onChange={setTags} maxTags={2}
      normalize={raw => raw.trim().toLowerCase()} validate={tag => tag === 'bad' ? 'Invalid tag' : null} />
  }
  render(<Example />)
  const user = userEvent.setup()
  const input = screen.getByRole('textbox', { name: 'Tags' })
  await user.type(input, 'FIRST,')
  expect(input).toHaveValue('')
  expect(screen.getAllByRole('button')).toHaveLength(1)
  await user.type(input, 'BAD{Enter}')
  expect(screen.getByRole('alert')).toHaveTextContent('Invalid tag')
  expect(input).toHaveAttribute('aria-invalid', 'true')
  await user.clear(input)
  await user.type(input, ' SECOND ')
  await user.tab()
  expect(screen.getByText('second')).toBeVisible()
  await user.type(input, 'third,')
  expect(screen.getByRole('alert')).toHaveTextContent(/2/)
  await user.clear(input)
  await user.keyboard('{Backspace}')
  expect(screen.queryByText('second')).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: /first/ }))
  expect(screen.queryByText('first')).not.toBeInTheDocument()
  expect(input).toHaveFocus()
})

it('chooses a filtered suggestion by keyboard and can disable blur commit', async () => {
  const change = vi.fn()
  const user = userEvent.setup()
  const { rerender } = render(<TagInput aria-label="Tags" value={[]} onChange={change}
    suggestions={['alpha', 'alpine', 'beta']} commitOnBlur={false} />)
  const input = screen.getByRole('combobox', { name: 'Tags' })
  await user.type(input, 'al')
  expect(screen.getAllByRole('option')).toHaveLength(2)
  await user.keyboard('{ArrowDown}{ArrowDown}{Enter}')
  expect(change).toHaveBeenLastCalledWith(['alpine'])
  await user.type(input, 'ignored')
  await user.tab()
  expect(change).toHaveBeenCalledTimes(1)
  rerender(<TagInput aria-label="Tags" value={['one']} onChange={change} readOnly />)
  expect(screen.getByRole('textbox')).toHaveAttribute('readonly')
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

it('offers a split primary action and menu alternatives with loading and disabled states', async () => {
  const primary = vi.fn()
  const secondary = vi.fn()
  const items = [{ id: 'alternate', label: 'Alternate', onSelect: secondary }]
  const user = userEvent.setup()
  const { rerender } = render(<SplitButton label="Start" onClick={primary} items={items} variant="secondary" />)
  await user.click(screen.getByRole('button', { name: 'Start' }))
  expect(primary).toHaveBeenCalledOnce()
  await user.click(screen.getByRole('button', { name: 'Другие действия' }))
  await user.click(screen.getByRole('menuitem', { name: 'Alternate' }))
  expect(secondary).toHaveBeenCalledOnce()
  rerender(<SplitButton label="Start" onClick={primary} items={items} loading />)
  expect(screen.getByRole('button', { name: 'Start' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Другие действия' })).toBeEnabled()
  rerender(<SplitButton label="Start" onClick={primary} items={items} disabled />)
  expect(screen.getByRole('button', { name: 'Другие действия' })).toBeDisabled()
})

it('exposes bulk actions only when selected and makes the exit state inert', async () => {
  const clear = vi.fn()
  const bar = (count: number) => <BulkActionBar selectedCount={count} actions={<button>Export</button>} onClear={clear} />
  const { rerender } = render(bar(3))
  const region = screen.getByRole('region', { name: 'Массовые действия' })
  expect(within(region).getByRole('status')).toHaveTextContent('3')
  await userEvent.click(within(region).getByRole('button', { name: 'Сбросить выбор' }))
  expect(clear).toHaveBeenCalledOnce()
  rerender(bar(0))
  expect(screen.queryByRole('region')).not.toBeInTheDocument()
  expect(region).toHaveAttribute('inert')
})

it('registers grouped shortcuts, removes them on unmount and ignores editable targets', () => {
  function Page() {
    useHotkeys({ '$mod+k': () => {} }, { description: 'Find item', group: 'Navigation' })
    return <button>Focus</button>
  }
  const fixture = (show: boolean) => (
    <HotkeyRegistryProvider>
      {show && <Page />}
      <input aria-label="Text" />
      <textarea aria-label="Notes" />
      <select aria-label="Select"><option>Choice</option></select>
      <div contentEditable>Editor</div>
      <ShortcutHelpDialog />
    </HotkeyRegistryProvider>
  )
  const { rerender } = render(fixture(true))
  for (const target of [screen.getByLabelText('Text'), screen.getByLabelText('Notes'), screen.getByLabelText('Select'), screen.getByText('Editor')]) {
    act(() => target.focus())
    fireEvent.keyDown(target, { key: '?', code: 'Slash', shiftKey: true })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  }
  act(() => screen.getByRole('button', { name: 'Focus' }).focus())
  fireEvent.keyDown(screen.getByRole('button', { name: 'Focus' }), { key: '?', code: 'Slash', shiftKey: true })
  const help = screen.getByRole('dialog', { name: 'Горячие клавиши' })
  expect(within(help).getByText('Navigation')).toBeVisible()
  expect(within(help).getByText('Find item')).toBeVisible()
  expect(within(help).getByText('k', { selector: 'kbd' })).toBeVisible()
  rerender(fixture(false))
  expect(within(help).queryByText('Find item')).not.toBeInTheDocument()
})

it.each(['items', 'legacy'])('closes the %s menu when an open split button becomes disabled', async api => {
  const activate = vi.fn()
  const changed = vi.fn()
  const menu = api === 'items' ? { items: [{ id: 'alternate', label: 'Alternate', onSelect: activate }] }
    : { menu: <DropdownMenuItem onSelect={activate}>Alternate</DropdownMenuItem> }
  const { rerender } = render(<SplitButton label="Start" {...menu} open onOpenChange={changed} />)
  const trigger = screen.getByRole('button', { name: 'Другие действия' })
  const item = await screen.findByRole('menuitem', { name: 'Alternate' })
  rerender(<SplitButton label="Start" {...menu} open disabled onOpenChange={changed} />)
  expect(trigger).toHaveAttribute('aria-expanded', 'false')
  expect(changed).toHaveBeenCalledExactlyOnceWith(false)
  fireEvent.keyDown(item, { key: 'Enter', code: 'Enter' })
  fireEvent.click(item)
  expect(activate).not.toHaveBeenCalled()
})

it.each([',', '/', '?'])('recognizes physical Shift+Slash with %s once outside editable controls', key => {
  const opened = vi.fn()
  render(<><button>Target</button><input aria-label="Draft" /><ShortcutHelpDialog onOpenChange={opened} /></>)
  const draft = screen.getByLabelText('Draft')
  const event = { key: ',', code: 'Slash', shiftKey: true }
  draft.focus()
  fireEvent.keyDown(window, event)
  expect(opened).not.toHaveBeenCalled()
  const target = screen.getByRole('button', { name: 'Target' })
  target.focus()
  fireEvent.keyDown(target, { ...event, key: '/', ctrlKey: true })
  expect(opened).not.toHaveBeenCalled()
  fireEvent.keyDown(target, { ...event, key })
  expect(opened).toHaveBeenCalledExactlyOnceWith(true)
})

it.each([
  ['$mod+k', [{ key: 'л', code: 'KeyK', mod: true }]],
  ['$mod+s', [{ key: 'ы', code: 'KeyS', mod: true }]],
  ['r', [{ key: 'к', code: 'KeyR' }]],
  ['j', [{ key: 'о', code: 'KeyJ' }]],
  ['k', [{ key: 'л', code: 'KeyK' }]],
  ['/', [{ key: '.', code: 'Slash' }]],
  ['?', [{ key: ',', code: 'Slash', shiftKey: true }]],
  ['?', [{ key: '?', code: 'Digit7', shiftKey: true }]],
  ['g o', [{ key: 'п', code: 'KeyG' }, { key: 'щ', code: 'KeyO' }]],
  ['g o', [{ key: 'g', code: 'KeyG' }, { key: 'щ', code: 'KeyO' }]],
  ['k', [{ key: 'k', code: 'KeyK' }]],
] as const)('handles %s once for %j outside editable fields', (binding, presses) => {
  const handler = vi.fn()
  function Page() {
    useHotkeys({ [binding]: handler })
    return <><button>Target</button><input aria-label="Draft" /><textarea aria-label="Notes" /></>
  }
  render(<Page />)
  const mac = /Mac|iPod|iPhone|iPad/.test(navigator.platform)
  for (const target of [screen.getByLabelText('Draft'), screen.getByLabelText('Notes'), screen.getByRole('button')]) {
    target.focus()
    for (const press of presses) {
      fireEvent.keyDown(target, {
        ...press,
        metaKey: 'mod' in press && mac,
        ctrlKey: 'mod' in press && !mac,
      })
    }
    expect(handler).toHaveBeenCalledTimes(target.tagName === 'BUTTON' ? 1 : 0)
  }
})

it('opens shortcut help for the Russian Shift+Digit7 question mark', () => {
  render(<ShortcutHelpDialog />)
  fireEvent.keyDown(document.body, { key: '?', code: 'Digit7', shiftKey: true })
  expect(screen.getByRole('dialog', { name: 'Горячие клавиши' })).toBeVisible()
})
