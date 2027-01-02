import { createRef } from 'react'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Slot } from 'radix-ui'
import { expect, it, vi } from 'vitest'
import { CommandPalette } from './command-palette'
import { SidebarSearchTrigger } from './sidebar-search-trigger'

it('opens and returns focus to the sidebar trigger while keeping the default dialog title', async () => {
  const user = userEvent.setup()
  render(<CommandPalette commands={[]} triggerVariant="sidebar-search" />)
  const trigger = screen.getByRole('button', { name: 'Поиск и переход' })
  expect(trigger).toHaveAttribute('aria-haspopup', 'dialog')
  expect(trigger).toHaveAttribute('aria-keyshortcuts', 'Meta+K Control+K')
  expect(within(trigger).getByText('⌘K')).toHaveAttribute('aria-hidden', 'true')

  await user.click(trigger)
  const palette = screen.getByRole('dialog', { name: 'Команды' })
  expect(within(palette).getByRole('combobox')).toHaveFocus()
  await user.keyboard('{Escape}')
  await waitFor(() => expect(trigger).toHaveFocus())
})

it('allows a trigger label and supports a disabled shortcut', () => {
  render(<CommandPalette commands={[]} label="Commands" triggerLabel="Find actions"
    triggerVariant="sidebar-search" shortcut={false} />)
  const trigger = screen.getByRole('button', { name: 'Find actions' })
  expect(trigger).not.toHaveAttribute('aria-keyshortcuts')
  expect(within(trigger).queryByText('⌘K')).not.toBeInTheDocument()
})

it('forwards the sidebar trigger ref and standard button props through asChild', async () => {
  const user = userEvent.setup()
  const ref = createRef<HTMLButtonElement>()
  const onClick = vi.fn()
  const { rerender } = render(<Slot.Root onClick={onClick}><SidebarSearchTrigger ref={ref} shortcut={null} disabled /></Slot.Root>)
  const trigger = screen.getByRole('button', { name: 'Поиск и переход' })
  expect(ref.current).toBe(trigger)
  expect(trigger).toBeDisabled()
  expect(within(trigger).queryByText('⌘K')).not.toBeInTheDocument()
  await user.click(trigger)
  expect(onClick).not.toHaveBeenCalled()
  rerender(<Slot.Root onClick={onClick}><SidebarSearchTrigger ref={ref} shortcut={null} /></Slot.Root>)
  await user.click(trigger)
  expect(onClick).toHaveBeenCalledOnce()
})
