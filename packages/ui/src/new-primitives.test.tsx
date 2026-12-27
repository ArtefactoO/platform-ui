import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { Card } from './card'
import { Field, Input } from './input'
import { Select } from './select'
import { FileInput } from './file-input'
import { ActionList } from './action-list'
import { KeyValueGrid } from './key-value-grid'
import { SidebarNav } from './app-shell'
import { ThemeControls } from './theme-controls'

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

it('preserves a native file field and displays uploaded names', async () => {
  const user = userEvent.setup()
  render(
    <form aria-label="Import">
      <Field label="Document" required><FileInput name="document" accept=".pem" /></Field>
      <button type="reset">Reset</button>
    </form>,
  )
  const control = screen.getByLabelText('Document')
  expect(control).toBeRequired()
  const file = new File(['sample'], 'example.pem', { type: 'application/x-pem-file' })
  await user.upload(control, file)
  expect(screen.getByText('example.pem')).toBeVisible()
  expect(new FormData(screen.getByRole<HTMLFormElement>('form')).get('document')).toEqual(file)
  await user.click(screen.getByRole('button', { name: 'Reset' }))
  expect(screen.getByText('Файл не выбран')).toBeVisible()
})

it('composes a Card with named facts and actionable native links and buttons', async () => {
  const user = userEvent.setup()
  const run = vi.fn()
  render(
    <Card title="Details" action={<button type="button">Refresh</button>} padded={false}>
      <KeyValueGrid items={[{ id: 'key', label: 'Identifier', value: 'sample-1', mono: true, copyValue: 'sample-1' }]} />
      <ActionList items={[
        { id: 'open', title: 'Open record', href: '#record' },
        { id: 'retry', title: 'Retry check', description: 'Run one check', onClick: run, tone: 'warn' },
      ]} />
      <SidebarNav items={[{ id: 'record', label: 'Record', href: '#record' }]} activeId="record" />
    </Card>,
  )
  expect(screen.getByRole('heading', { name: 'Details' })).toBeVisible()
  expect(screen.getByText('Identifier').tagName).toBe('DT')
  expect(screen.getByText('sample-1').closest('dd')).toHaveClass('tabular-nums')
  expect(screen.getByRole('button', { name: 'Копировать: Identifier' })).toBeVisible()
  expect(screen.getByRole('link', { name: 'Open record' })).toHaveAttribute('href', '#record')
  expect(screen.getByRole('link', { name: 'Record' })).toHaveAttribute('aria-current', 'page')
  const retry = screen.getByRole('button', { name: 'Retry check' })
  expect(retry).toHaveAccessibleDescription('Run one check')
  await user.click(retry)
  expect(run).toHaveBeenCalledOnce()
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
