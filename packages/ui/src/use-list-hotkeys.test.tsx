import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useListHotkeys, type UseListHotkeysOptions } from './use-list-hotkeys'

function Example(props: UseListHotkeysOptions) {
  useListHotkeys(props)
  return <>
    <input aria-label="Input" />
    <div contentEditable suppressContentEditableWarning tabIndex={0} role="textbox" aria-label="Editable" />
    <div role="tab" tabIndex={0}>Tab</div>
    <div role="listbox" tabIndex={0}>List</div>
    <button role="combobox" aria-controls="items" aria-expanded="false">Select</button>
  </>
}

it('supports horizontal wrapping and protects native controls, composite widgets and modals', () => {
  const onSelect = vi.fn()
  const onClear = vi.fn()
  const options = { ids: ['a', 'b'], selectedId: 'a', onSelect, onClear, loop: true, orientation: 'horizontal' } as const
  render(<Example {...options} />)
  fireEvent.keyDown(document.body, { key: 'о', code: 'KeyJ' })
  expect(onSelect).not.toHaveBeenCalled()
  for (const element of [...screen.getAllByRole('textbox'), screen.getByRole('tab'), screen.getByRole('listbox'), screen.getByRole('combobox')]) {
    element.focus()
    fireEvent.keyDown(element, { key: 'ArrowLeft', code: 'ArrowLeft' })
  }
  expect(onSelect).not.toHaveBeenCalled()
  screen.getByRole('combobox').blur()
  fireEvent.keyDown(document.body, { key: 'ArrowLeft', code: 'ArrowLeft' })
  expect(onSelect).toHaveBeenCalledExactlyOnceWith('b')
  const dialog = document.createElement('dialog')
  dialog.open = true
  document.body.append(dialog)
  fireEvent.keyDown(document.body, { key: 'Escape', code: 'Escape' })
  expect(onClear).not.toHaveBeenCalled()
  dialog.remove()
  fireEvent.keyDown(document.body, { key: 'Escape', code: 'Escape' })
  expect(onClear).toHaveBeenCalledOnce()
})

it('stays inactive when its own scope is inside an open dialog', () => {
  const onSelect = vi.fn()
  const scopeRef = { current: null }
  render(<dialog open><div ref={scopeRef} tabIndex={0} role="region" aria-label="Rows">
    <Example ids={['a', 'b']} selectedId="a" onSelect={onSelect} scopeRef={scopeRef} />
  </div></dialog>)
  const region = screen.getByRole('region', { name: 'Rows' })
  region.focus()
  fireEvent.keyDown(region, { key: 'ArrowDown', code: 'ArrowDown' })
  expect(onSelect).not.toHaveBeenCalled()
})
