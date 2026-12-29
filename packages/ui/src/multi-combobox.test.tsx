import { useState } from 'react'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { MultiCombobox } from './multi-combobox'
import { Dialog } from './dialog'
import { Drawer } from './drawer'

function Example({ contentAriaLabel }: { contentAriaLabel?: string }) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  return (
    <MultiCombobox
      label="Роли подключения"
      contentAriaLabel={contentAriaLabel}
      selected={selected}
      onChange={setSelected}
      options={[
        { value: 'read', label: 'readAnyDatabase' },
        { value: 'admin', label: 'dbAdminAnyDatabase' },
      ]}
    />
  )
}

describe('MultiCombobox', () => {
  it.each([
    [undefined, 'Роли подключения'],
    ['Выбор ролей', 'Выбор ролей'],
  ])('names the dialog when contentAriaLabel is %s', async (contentAriaLabel, name) => {
    const user = userEvent.setup()
    render(<Example contentAriaLabel={contentAriaLabel} />)
    await user.click(screen.getByRole('combobox', { name: 'Роли подключения' }))
    expect(screen.getByRole('dialog', { name })).toHaveAttribute('data-slot', 'multi-combobox-content')
  })

  it.each([
    ['dialog', true], ['drawer', true], ['dialog', false], ['drawer', false],
  ] as const)('dismisses only the picker inside %s and preserves overlay-close=%s', async (kind, closeOnOverlayClick) => {
    const submit = vi.fn()
    const close = vi.fn()
    function InModal() {
      const [open, setOpen] = useState(false)
      const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
      const Modal = kind === 'dialog' ? Dialog : Drawer
      return <>
        <button type="button" onClick={() => setOpen(true)}>Открыть права</button>
        <Modal open={open} onClose={() => { close(); setOpen(false) }} title="Права" closeOnOverlayClick={closeOnOverlayClick}>
          <form onSubmit={event => { event.preventDefault(); submit() }}>
            <MultiCombobox label="Data views" selected={selected} onChange={setSelected} options={[
              { value: 'read', label: 'Logs' }, { value: 'metrics', label: 'Metrics' },
            ]} />
            <div data-testid="blank-space">Пустая область</div>
            <button type="submit">Применить</button>
          </form>
          <output aria-label="Выбранные значения">{[...selected].join(',')}</output>
        </Modal>
      </>
    }
    const user = userEvent.setup()
    render(<InModal />)
    const opener = screen.getByRole('button', { name: 'Открыть права' })
    await user.click(opener)
    const trigger = screen.getByRole('combobox', { name: 'Data views' })
    await user.click(trigger)
    const content = document.querySelector<HTMLElement>('[data-slot="multi-combobox-content"]')!
    expect(content.closest(`[data-slot="${kind}-content"]`)).not.toBeNull()
    await user.click(screen.getByRole('checkbox', { name: 'Logs' }))
    await user.click(screen.getByRole('checkbox', { name: 'Metrics' }))
    const search = within(content).getByRole('combobox')
    await user.type(search, 'Logs')
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await user.click(screen.getByTestId('blank-space'))
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'))
    expect(screen.getByRole('dialog', { name: 'Права' })).toBeInTheDocument()
    expect(screen.getByLabelText('Выбранные значения')).toHaveTextContent('read,metrics')
    expect(submit).not.toHaveBeenCalled()
    expect(close).not.toHaveBeenCalled()

    await user.click(trigger)
    expect(within(document.querySelector<HTMLElement>('[data-slot="multi-combobox-content"]')!).getByRole('combobox')).toHaveValue('')
    expect(screen.getByRole('checkbox', { name: 'Logs' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Metrics' })).toBeChecked()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'))
    await waitFor(() => expect(trigger).toHaveFocus())
    expect(screen.getByRole('dialog', { name: 'Права' })).toBeInTheDocument()

    await user.click(trigger)
    await user.click(document.querySelector(`[data-slot="${kind}-overlay"]`)!)
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'))
    expect(screen.getByRole('dialog', { name: 'Права' })).toBeInTheDocument()
    expect(close).not.toHaveBeenCalled()
    expect(submit).not.toHaveBeenCalled()
    await user.click(document.querySelector(`[data-slot="${kind}-overlay"]`)!)
    if (!closeOnOverlayClick) {
      expect(screen.getByRole('dialog', { name: 'Права' })).toBeInTheDocument()
      expect(close).not.toHaveBeenCalled()
      await user.keyboard('{Escape}')
    }
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(opener).toHaveFocus())
  })

  it('keeps checkbox, optional icon and label columns aligned for every option and All', async () => {
    const user = userEvent.setup()
    render(<MultiCombobox label="Profiles" selected={new Set()} onChange={() => {}} options={[
      { value: 'read', label: 'Read' }, { value: 'admin', label: 'Admin', icon: <span>!</span> },
    ]} />)
    await user.click(screen.getByRole('combobox', { name: 'Profiles' }))
    const boxes = ['Все', 'Read', 'Admin'].map(name => screen.getByRole('checkbox', { name }))
    for (const box of boxes) {
      expect(box.parentElement).toHaveClass('grid-cols-[1rem_1rem_minmax(0,1fr)]')
      expect(box.children).toHaveLength(3)
    }
  })
  it('keeps the list open and selects several independent values', async () => {
    const user = userEvent.setup()
    render(<Example />)

    await user.click(screen.getAllByRole('combobox', { name: 'Роли подключения' })[0]!)
    expect(document.querySelector('[data-slot="multi-combobox-content"]')).toHaveClass(
      'ui-popover-surface', 'z-(--ui-z-popover)',
    )
    await user.click(screen.getByRole('checkbox', { name: 'readAnyDatabase' }))
    await user.click(screen.getByRole('checkbox', { name: 'dbAdminAnyDatabase' }))

    expect(screen.getByRole('checkbox', { name: 'readAnyDatabase' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'dbAdminAnyDatabase' })).toBeChecked()
    expect(screen.getAllByRole('combobox', { name: 'Роли подключения' })[0]).toHaveTextContent('Все')
  })
})
