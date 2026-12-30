import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { Button } from './button'
import { Drawer } from './drawer'
import { DropdownMenu, DropdownMenuItem, SplitButton } from './dropdown-menu'
import { Kbd } from './kbd'
import { Popover } from './popover'
import { usePopoverSurfaceExit } from './popover-motion'
import { Select, type SelectOption } from './select'
import { SegmentedControl, Tabs } from './tabs'
import { ThemeControls } from './theme-controls'
import { Checkbox, Switch } from './toggles'
import { useHotkeys, type HotkeyBindings } from './use-hotkeys'

const choices = [
  { value: 'active', label: 'Active', content: 'Current events' },
  { value: 'failed', label: 'Failed', content: 'Failed events', disabled: true },
  { value: 'resolved', label: 'Resolved', content: 'Past events' },
]

describe('operator controls', () => {
  it('moves focus out immediately on exit and restores entry focus when the surface is reused', async () => {
    function Surface({ open }: { open: boolean }) {
      const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null)
      const { ref } = usePopoverSurfaceExit(trigger)
      return <>
        <button ref={setTrigger}>Open</button>
        <button>Outside</button>
        <div ref={ref} data-state={open ? 'open' : 'closed'}>
          <button hidden>Hidden</button>
          <div style={{ display: 'none' }}><button>Hidden parent</button></div>
          <button style={{ visibility: 'hidden' }}>Invisible</button>
          <button tabIndex={-1}>Skip</button>
          <a href="#details">Details</a>
          <input aria-label="Search" />
        </div>
      </>
    }

    vi.useFakeTimers()
    try {
      const { rerender } = render(<Surface open />)
      const trigger = screen.getByRole('button', { name: 'Open' })
      const outside = screen.getByRole('button', { name: 'Outside' })
      const input = screen.getByRole('textbox', { name: 'Search' })
      input.focus()

      rerender(<Surface open={false} />)
      await Promise.resolve()
      expect(input.parentElement).toHaveAttribute('inert')
      expect(document.body).toHaveFocus()
      outside.focus()
      await vi.runOnlyPendingTimersAsync()
      expect(outside).toHaveFocus()

      trigger.focus()
      rerender(<Surface open />)
      await Promise.resolve()
      expect(input.parentElement).not.toHaveAttribute('inert')
      expect(input).toHaveFocus()
    } finally {
      vi.useRealTimers()
    }
  })

  it('ignores a previous menu’s deferred close autofocus after reopening', async () => {
    const onCloseAutoFocus = vi.fn()
    const menu = (open: boolean) => (
      <DropdownMenu open={open} onCloseAutoFocus={onCloseAutoFocus} trigger={<Button>Open options</Button>}>
        <DropdownMenuItem>Alternate</DropdownMenuItem>
      </DropdownMenu>
    )

    vi.useFakeTimers()
    try {
      const { rerender } = render(menu(true))
      expect(screen.getByRole('menuitem', { name: 'Alternate' })).toBeVisible()
      rerender(menu(false))
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
      rerender(menu(true))
      await act(() => vi.runOnlyPendingTimersAsync())
      expect(screen.getByRole('menuitem', { name: 'Alternate' })).toBeVisible()
      expect(onCloseAutoFocus).not.toHaveBeenCalled()

      rerender(menu(false))
      await act(() => vi.runOnlyPendingTimersAsync())
      expect(onCloseAutoFocus).toHaveBeenCalledOnce()
    } finally {
      vi.useRealTimers()
    }
  })

  it('navigates tabs and selects a segment from the keyboard', async () => {
    const user = userEvent.setup()
    const { container } = render(<main>
      <Tabs label="Status" items={choices} />
      <SegmentedControl label="View" items={[{ value: 'table', label: 'Table' }, { value: 'board', label: 'Board' }]} />
      <Switch label="Live updates" />
      <Checkbox label="Select rows" />
      <Kbd>?</Kbd>
    </main>)
    expect(screen.getByRole('radio', { name: 'Table' })).toHaveClass('ui-touch-target', 'min-h-7', 'py-0.5', 'px-2.5')
    const active = screen.getByRole('tab', { name: 'Active' })
    expect(active).toHaveAttribute('aria-selected', 'true')
    expect(active.querySelector('[aria-hidden="true"]')).toHaveClass('inset-x-0', '-bottom-px')
    act(() => active.focus())
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('tab', { name: 'Resolved' })).toHaveAttribute('aria-selected', 'true')
    const panel = screen.getByRole('tabpanel', { name: 'Resolved' })
    expect(panel).toHaveTextContent('Past events')
    expect(panel).toHaveClass('ui-tabs-content')
    expect(screen.getAllByRole('tabpanel')).toEqual([panel])

    const table = screen.getByRole('radio', { name: 'Table' })
    const view = screen.getByRole('radiogroup', { name: 'View' })
    expect(view).toHaveClass('border-line', 'bg-bg')
    expect(table.querySelector('[aria-hidden="true"]')).toHaveClass('border-line', 'bg-panel')
    act(() => table.focus())
    await user.keyboard('{ArrowRight>}')
    const board = screen.getByRole('radio', { name: 'Board' })
    await waitFor(() => expect(board).toBeChecked())
    expect(board.querySelector('[aria-hidden="true"]')).toHaveClass('border-line', 'bg-panel')
    expect(table.querySelector('[aria-hidden="true"]')).toBeNull()
    await user.keyboard('{/ArrowRight}')
    expect((await axe(container, { rules: { 'color-contrast': { enabled: false } } })).violations).toEqual([])
  })

  it('styles select, tab and menu focus through the keyboard focus selector', async () => {
    const user = userEvent.setup()
    render(<>
      <Select aria-label="Rows" defaultValue="24" options={[{ value: '24', label: '24' }, { value: '48', label: '48' }]} />
      <Tabs label="Status" items={choices} />
      <DropdownMenu trigger={<Button>Actions</Button>}>
        <DropdownMenuItem>Open</DropdownMenuItem>
      </DropdownMenu>
    </>)
    const select = screen.getByRole('combobox', { name: 'Rows' })
    expect(select).toHaveClass('border-control', 'focus-visible:outline-focus')
    expect(select).not.toHaveClass('border-focus')
    await user.tab()
    expect(select).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    const option = await screen.findByRole('option', { name: '24' })
    expect(option).toHaveClass('data-[highlighted]:bg-selected', 'focus-visible:outline-focus')
    expect(option).not.toHaveClass('data-[highlighted]:outline-focus')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(select).toHaveFocus())

    await user.tab()
    const active = screen.getByRole('tab', { name: 'Active' })
    expect(active).toHaveFocus()
    expect(active).toHaveClass('focus-visible:outline-focus')
    const tabList = screen.getByRole('tablist', { name: 'Status' })
    await user.click(screen.getByRole('tab', { name: 'Resolved' }))
    expect(tabList).toHaveAttribute('data-ui-pointer-focus')
    const resolved = screen.getByRole('tab', { name: 'Resolved' })
    await user.tab({ shift: true })
    expect(select).toHaveFocus()
    await user.tab()
    await waitFor(() => expect(resolved).toHaveFocus())
    await user.keyboard('{ArrowLeft}')
    expect(active).toHaveFocus()
    expect(tabList).not.toHaveAttribute('data-ui-pointer-focus')
    const actions = screen.getByRole('button', { name: 'Actions' })
    await user.click(actions)
    const item = screen.getByRole('menuitem', { name: 'Open' })
    expect(item).toHaveClass('data-[highlighted]:bg-selected', 'focus-visible:outline-focus')
    expect(item).not.toHaveClass('data-[highlighted]:outline-focus')
    expect(actions).toHaveAttribute('data-ui-pointer-focus')
    await user.keyboard('{ArrowDown}')
    expect(actions).not.toHaveAttribute('data-ui-pointer-focus')
  })

  it('makes the Radix-hidden background inert while a nested select is open', async () => {
    const user = userEvent.setup()
    const { container } = render(<>
      <button>Background</button>
      <Popover label="Filters" trigger={<Button>Open filters</Button>}>
        <Select aria-label="State" defaultValue="open" options={[{ value: 'open', label: 'Open' }]} />
      </Popover>
    </>)
    await user.click(screen.getByRole('button', { name: 'Open filters' }))
    const trigger = screen.getByRole('combobox', { name: 'State' })
    trigger.focus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('option', { name: 'Open' })).toHaveFocus()
    await waitFor(() => expect(container).toHaveAttribute('inert'))
    expect(container).toHaveAttribute('aria-hidden', 'true')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(trigger).toHaveFocus())
    expect(container).not.toHaveAttribute('inert')
    expect(container).not.toHaveAttribute('aria-hidden')
  })

  it('preserves flat options with options metadata in a mixed list', async () => {
    interface Item extends SelectOption { options?: { pinned: boolean } }
    const items: readonly Item[] = [
      { value: 'one', label: 'One', options: undefined },
      { value: 'two', label: 'Two', options: { pinned: true } },
    ]
    const user = userEvent.setup()
    const changed = vi.fn()
    render(<Select aria-label="Task" defaultValue="one" onValueChange={changed}
      options={[...items, { label: 'More', options: [{ value: 'three', label: 'Three' }] }]} />)
    const trigger = screen.getByRole('combobox', { name: 'Task' })
    expect(trigger).toHaveTextContent('One')
    trigger.focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('option', { name: 'Two' })).toBeVisible()
    expect(within(screen.getByRole('group', { name: 'More' })).getByRole('option', { name: 'Three' })).toBeVisible()
    await user.keyboard('{ArrowDown}{Enter}')
    expect(changed).toHaveBeenCalledExactlyOnceWith('two')
    expect(trigger).toHaveTextContent('Two')
  })

  it('suspends the drawer scroll area while select owns focus and restores its trigger', async () => {
    const user = userEvent.setup()
    const changed = vi.fn()
    render(<Drawer open title="Details" onClose={vi.fn()}>
      <Select aria-label="State" defaultValue="open" options={[
        { value: 'open', label: 'Open' },
        { value: 'closed', label: 'Closed' },
      ]} onValueChange={changed} />
      <div style={{ height: 1100 }}>Details</div>
    </Drawer>)
    const trigger = screen.getByRole('combobox', { name: 'State' })
    const body = trigger.closest('[data-slot="drawer-body"]')!
    expect(body).toHaveClass('overflow-y-auto', 'inert:overflow-y-hidden')
    expect(body.closest('[inert]')).toBeNull()

    trigger.focus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('option', { name: 'Open' })).toHaveFocus()
    expect(body.closest('[inert]')).toHaveAttribute('data-slot', 'drawer-panel')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(trigger).toHaveFocus())
    expect(body.closest('[inert]')).toBeNull()

    await user.keyboard('{ArrowDown}{ArrowDown}')
    await waitFor(() => expect(screen.getByRole('option', { name: 'Closed' })).toHaveFocus())
    await user.keyboard('{Enter}')
    expect(changed).toHaveBeenCalledExactlyOnceWith('closed')
    await waitFor(() => expect(trigger).toHaveFocus())
    expect(body.closest('[inert]')).toBeNull()
  })

  it('uses native keyboard and form behavior for switches and mixed checkboxes', async () => {
    const user = userEvent.setup()
    render(<form aria-label="Options">
      <Switch label="Live" name="live" value="yes" />
      <Checkbox label="All rows" name="all" defaultChecked="indeterminate" />
    </form>)
    const toggle = screen.getByRole('switch', { name: 'Live' })
    const checkbox = screen.getByRole('checkbox', { name: 'All rows' })
    expect(checkbox).toBePartiallyChecked()
    await user.tab()
    expect(toggle).toHaveFocus()
    await user.keyboard(' ')
    await user.tab()
    expect(checkbox).toHaveFocus()
    await user.keyboard(' ')
    expect(checkbox).toBeChecked()
    expect(new FormData(screen.getByRole<HTMLFormElement>('form')).get('live')).toBe('yes')
  })

  it('separates the primary action from the keyboard-operable alternatives', async () => {
    const user = userEvent.setup()
    const primary = vi.fn()
    const alternative = vi.fn()
    render(<SplitButton menuLabel="Other ways" onClick={primary} menu={
      <DropdownMenuItem onSelect={alternative}>Open in app</DropdownMenuItem>
    }>Open in browser</SplitButton>)
    await user.click(screen.getByRole('button', { name: 'Open in browser' }))
    const trigger = screen.getByRole('button', { name: 'Other ways' })
    act(() => trigger.focus())
    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('menuitem', { name: 'Open in app' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(primary).toHaveBeenCalledOnce()
    expect(alternative).toHaveBeenCalledOnce()
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it('keeps floating content inside a drawer and restores focus in layers', async () => {
    const user = userEvent.setup()
    const action = vi.fn()
    function Example() {
      const [open, setOpen] = useState(false)
      return <>
        <Button onClick={() => setOpen(true)}>Open details</Button>
        <Drawer open={open} onClose={() => setOpen(false)} title="Details" headerActions={
          <DropdownMenu trigger={<Button>Actions</Button>}>
            <DropdownMenuItem onSelect={action}>Copy details</DropdownMenuItem>
          </DropdownMenu>
        }>
          <Popover trigger={<Button>Time range</Button>} label="Range editor">
            <label>From <input /></label>
          </Popover>
        </Drawer>
      </>
    }
    render(<Example />)
    const opener = screen.getByRole('button', { name: 'Open details' })
    await user.click(opener)
    const drawer = screen.getByRole('dialog', { name: 'Details' })
    const menuButton = within(drawer).getByRole('button', { name: 'Actions' })
    await user.click(menuButton)
    await user.click(within(drawer).getByRole('menuitem', { name: 'Copy details' }))
    expect(action).toHaveBeenCalledOnce()
    const trigger = within(drawer).getByRole('button', { name: 'Time range' })
    await user.click(trigger)
    const popover = within(drawer).getByRole('dialog', { name: 'Range editor' })
    expect(drawer).toContainElement(popover)
    expect(within(popover).getByRole('textbox')).toHaveFocus()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(trigger).toHaveFocus())
    expect(drawer).toHaveAttribute('data-state', 'open')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(drawer).not.toBeInTheDocument())
    await waitFor(() => expect(opener).toHaveFocus())
  })

  it('restores persisted themes and switches to system mode', async () => {
    const user = userEvent.setup()
    const change = new EventTarget()
    let matches = false
    vi.stubGlobal('matchMedia', (query: string) => Object.assign(change, { matches, media: query }))
    localStorage.setItem('test-palette', 'orange')
    localStorage.setItem('test-scheme', 'light')
    localStorage.setItem('test-scheme-contrast', 'soft')
    const { unmount } = render(<ThemeControls paletteStorageKey="test-palette" themeStorageKey="test-scheme" defaultPalette="emerald" />)
    try {
      expect(document.documentElement).toHaveAttribute('data-palette', 'orange')
      expect(document.documentElement).toHaveAttribute('data-theme', 'light')
      await user.click(screen.getByRole('button', { name: 'Режим оформления' }))
      expect(screen.getByRole('menuitemradio', { name: 'Светлый' })).toBeChecked()
      const contrast = within(screen.getByRole('group', { name: 'Контраст' }))
      expect(contrast.getByRole('menuitemradio', { name: 'Мягкий' })).toBeChecked()
      expect(contrast.getByRole('menuitemradio', { name: 'Сбалансированный' })).toBeEnabled()
      await user.click(contrast.getByRole('menuitemradio', { name: 'Высокий' }))
      expect(localStorage.getItem('test-scheme-contrast')).toBe('high')
      expect(document.documentElement).toHaveAttribute('data-contrast', 'high')
      expect(document.documentElement).toHaveAttribute('data-theme', 'light')
      await user.click(screen.getByRole('button', { name: 'Режим оформления' }))
      await user.click(screen.getByRole('menuitemradio', { name: 'Системный' }))
      expect(localStorage.getItem('test-scheme')).toBe('system')
      expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
      matches = true
      act(() => { change.dispatchEvent(new Event('change')) })
      expect(document.documentElement).toHaveAttribute('data-theme', 'light')
      await user.click(screen.getByRole('button', { name: 'Выбрать цветовую систему' }))
      await user.click(screen.getByRole('menuitemradio', { name: 'Emerald' }))
      expect(document.documentElement).toHaveAttribute('data-palette', 'emerald')
      expect(localStorage.getItem('test-palette')).toBe('emerald')
    } finally {
      unmount()
      vi.unstubAllGlobals()
      localStorage.removeItem('test-palette')
      localStorage.removeItem('test-scheme')
      localStorage.removeItem('test-scheme-contrast')
      delete document.documentElement.dataset.contrast
      delete document.documentElement.dataset.palette
      delete document.documentElement.dataset.theme
    }
  })

  it('ignores editable targets, composition and disabled bindings', () => {
    const run = vi.fn()
    const keys = { r: run } satisfies HotkeyBindings
    function Example({ enabled }: { enabled: boolean }) {
      useHotkeys(keys, { enabled })
      return <main>
        <input aria-label="Input" /><textarea aria-label="Text" /><select aria-label="Select" />
        <div contentEditable suppressContentEditableWarning><span>Editable</span></div>
        <button type="button">Action</button>
      </main>
    }
    const { rerender } = render(<Example enabled />)
    for (const name of ['Input', 'Text', 'Select']) {
      fireEvent.keyDown(screen.getByLabelText(name), { key: 'r', code: 'KeyR' })
    }
    fireEvent.keyDown(screen.getByText('Editable'), { key: 'r', code: 'KeyR' })
    const action = screen.getByRole('button', { name: 'Action' })
    fireEvent.keyDown(action, { key: 'r', code: 'KeyR', isComposing: true })
    expect(run).not.toHaveBeenCalled()
    fireEvent.keyDown(action, { key: 'r', code: 'KeyR' })
    expect(run).toHaveBeenCalledOnce()
    rerender(<Example enabled={false} />)
    fireEvent.keyDown(action, { key: 'r', code: 'KeyR' })
    expect(run).toHaveBeenCalledOnce()
  })
})
