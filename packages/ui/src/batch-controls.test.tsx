import { useState } from 'react'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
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
