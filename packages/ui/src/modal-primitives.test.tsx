import { useRef, useState } from 'react'
import type { ComponentType } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ConfirmDialog } from './confirm-dialog'
import { CopyButton } from './copy-button'
import { Dialog } from './dialog'
import type { DialogProps } from './dialog'
import { Drawer } from './drawer'
import { HelpTip } from './help-tip'
import { SaveBar } from './save-bar'
import { Select } from './select'
import { ToastProvider, useToast } from './toast'

const motionPreference = vi.hoisted(() => ({ reduced: false as boolean | null }))

vi.mock('./motion-preference', async (importOriginal) => ({
  ...await importOriginal<typeof import('./motion-preference')>(),
  useReducedMotion: () => motionPreference.reduced,
}))

beforeEach(() => {
  motionPreference.reduced = false
})

type ModalKind = 'dialog' | 'drawer'

it('keeps HelpTip in the Drawer and returns focus on Escape', async () => {
  const user = userEvent.setup()
  const onClose = vi.fn()
  render(<Drawer open title="Details" onClose={onClose}>
    <HelpTip label="About this field"><a href="#details">Read more</a></HelpTip>
  </Drawer>)
  const drawer = screen.getByRole('dialog', { name: 'Details' })
  const trigger = screen.getByRole('button', { name: 'About this field' })
  await user.click(trigger)
  expect(drawer).toContainElement(await screen.findByRole('link', { name: 'Read more' }))
  await user.keyboard('{Escape}')
  expect(trigger).toHaveFocus()
  expect(onClose).not.toHaveBeenCalled()
})

function ModalHarness({
  kind,
  closeOnOverlayClick = true,
  preventCloseWhenDirty,
  explicitInitialFocus = true,
  children,
}: {
  kind: ModalKind
  closeOnOverlayClick?: boolean
  preventCloseWhenDirty?: boolean
  explicitInitialFocus?: boolean
  children?: DialogProps['children']
}) {
  const [open, setOpen] = useState(false)
  const initialFocusRef = useRef<HTMLButtonElement>(null)
  const Modal = (kind === 'dialog' ? Dialog : Drawer) as ComponentType<DialogProps>

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Открыть {kind}
      </button>
      <a href="#background">Фоновая ссылка</a>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Выдать доступ"
        description="Выберите параметры нового доступа"
        initialFocusRef={explicitInitialFocus ? initialFocusRef : undefined}
        closeOnOverlayClick={closeOnOverlayClick}
        preventCloseWhenDirty={preventCloseWhenDirty}
      >
        <button ref={initialFocusRef} type="button">
          Первый контрол
        </button>
        <button type="button">Второй контрол</button>
        {children}
      </Modal>
    </>
  )
}

describe.each<ModalKind>(['dialog', 'drawer'])('%s accessibility foundation', (kind) => {
  it('starts the backdrop and panel exits at their own current opacity', () => {
    render(<ModalHarness kind={kind} />)
    const opener = screen.getByRole('button', { name: `Открыть ${kind}` })
    opener.focus()
    fireEvent.click(opener)
    const overlay = document.querySelector<HTMLElement>(`[data-slot="${kind}-overlay"]`)!
    const panel = document.querySelector<HTMLElement>(`[data-slot="${kind}-panel"]`)!
    overlay.style.opacity = '0.25'
    panel.style.opacity = '0.55'

    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    const exit = document.querySelector<HTMLElement>(`[data-slot="${kind}-exit"]`)!
    expect(exit.firstElementChild).toHaveStyle({ opacity: '0.25' })
    expect(exit.lastElementChild).toHaveStyle({ opacity: '0.55' })
  })

  it('starts a new session when reopened during the visual exit', async () => {
    const user = userEvent.setup()
    const Modal = kind === 'dialog' ? Dialog : Drawer
    const fixture = (open: boolean) => (
      <>
        <button type="button">Background</button>
        <Modal open={open} onClose={() => {}} title="Settings">
          <input aria-label="Draft" />
          <Select aria-label="Schedule" options={[{ value: 'daily', label: 'Daily' }]} />
        </Modal>
      </>
    )
    const { rerender } = render(fixture(true))
    const modal = screen.getByRole('dialog')
    const input = screen.getByRole('textbox', { name: 'Draft' })
    await user.type(input, 'old draft')
    await user.tab()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    rerender(fixture(false))
    expect(modal).not.toBeInTheDocument()
    expect(document.querySelector(`[data-slot="${kind}-exit"]`)).toHaveAttribute('inert')
    rerender(fixture(true))
    expect(screen.getByRole('dialog')).not.toBe(modal)
    const newInput = screen.getByRole('textbox', { name: 'Draft' })
    expect(newInput).toHaveFocus()
    expect(newInput).toHaveValue('')
    expect(screen.getByRole('combobox', { name: 'Schedule' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    await user.tab()
    await user.tab({ shift: true })
    expect(newInput).toHaveFocus()
  })

  it('has a labelled title and description and moves initial focus', async () => {
    const user = userEvent.setup()
    render(<ModalHarness kind={kind} />)

    await user.click(screen.getByRole('button', { name: `Открыть ${kind}` }))

    const modal = screen.getByRole('dialog', { name: 'Выдать доступ' })
    expect(modal).toHaveAccessibleDescription('Выберите параметры нового доступа')
    expect(modal).toHaveAttribute('aria-modal', 'true')
    expect(modal).toHaveAttribute('data-slot', kind + '-content')
    const panel = modal.querySelector(`[data-slot="${kind}-panel"]`)
    expect(panel).toHaveClass(kind === 'dialog'
      ? 'shadow-[var(--highlight-inset),var(--elevation-3)]'
      : 'shadow-[var(--elevation-3)]')
    expect(panel).not.toHaveClass('shadow-2xl')
    expect(screen.getByRole('button', { name: 'Первый контрол' })).toHaveFocus()
  })

  it('skips the close action when choosing default initial focus', async () => {
    const user = userEvent.setup()
    render(<ModalHarness kind={kind} explicitInitialFocus={false} />)

    await user.click(screen.getByRole('button', { name: `Открыть ${kind}` }))

    expect(screen.getByRole('button', { name: 'Первый контрол' })).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Закрыть' })).not.toHaveFocus()
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('contains Tab focus inside the modal', async () => {
    const user = userEvent.setup()
    render(<ModalHarness kind={kind} />)

    await user.click(screen.getByRole('button', { name: `Открыть ${kind}` }))
    await user.tab()
    expect(screen.getByRole('button', { name: 'Второй контрол' })).toHaveFocus()

    await user.tab()
    const close = screen.getByRole('button', { name: 'Закрыть' })
    expect(close).toHaveFocus()
    expect(close).toHaveClass('ui-icon-button')
    expect(screen.getByRole('tooltip')).toHaveTextContent('Закрыть')
    const backgroundLink = screen.getByText('Фоновая ссылка')
    expect(backgroundLink).not.toHaveFocus()
    expect(backgroundLink.closest('[aria-hidden="true"]')).not.toBeNull()
  })

  it('closes on Escape and restores focus to the opener', async () => {
    const user = userEvent.setup()
    render(<ModalHarness kind={kind} />)
    const trigger = screen.getByRole('button', { name: `Открыть ${kind}` })

    await user.click(trigger)
    await user.keyboard('{Escape}')

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it('closes on overlay interaction by default', async () => {
    const user = userEvent.setup()
    render(<ModalHarness kind={kind} />)

    await user.click(screen.getByRole('button', { name: `Открыть ${kind}` }))
    const overlay = document.querySelector(`[data-slot="${kind}-overlay"]`)
    expect(overlay).not.toBeNull()
    await user.click(overlay as Element)

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('keeps the modal open when overlay close is disabled', async () => {
    const user = userEvent.setup()
    render(<ModalHarness kind={kind} closeOnOverlayClick={false} />)

    await user.click(screen.getByRole('button', { name: `Открыть ${kind}` }))
    const overlay = document.querySelector(`[data-slot="${kind}-overlay"]`)
    expect(overlay).not.toBeNull()
    await user.click(overlay as Element)

    expect(screen.getByRole('dialog', { name: 'Выдать доступ' })).toBeInTheDocument()
  })
})

describe.each<ModalKind>(['dialog', 'drawer'])('%s with SaveBar', kind => {
  it('keeps the portal, its actions and its expanded diff in the focus trap', async () => {
    const user = userEvent.setup()
    let saves = 0
    render(<ModalHarness kind={kind}>
      <SaveBar open onSave={() => { saves++ }} diff={<button type="button">Детали</button>} />
    </ModalHarness>)

    await user.click(screen.getByRole('button', { name: `Открыть ${kind}` }))
    const modal = screen.getByRole('dialog', { name: 'Выдать доступ' })
    const bar = modal.querySelector<HTMLElement>('[data-slot="modal-save-bar"] > [data-slot="save-bar"]')
    expect(bar).toHaveClass('fixed', 'z-[60]')
    expect(modal.querySelector(`[data-slot="${kind}-panel"]`)).not.toContainElement(bar)
    expect(modal).toHaveAttribute('data-slot', kind + '-content')
    expect(modal).toHaveAttribute('aria-modal', 'true')
    if (kind === 'drawer') {
      expect(modal).toHaveAttribute('data-side', 'right')
      expect(modal).toHaveAttribute('data-modal', 'true')
    }

    const trigger = screen.getByRole('button', { name: 'Что изменится' })
    const save = screen.getByRole('button', { name: 'Сохранить' })
    await user.tab()
    await user.tab()
    expect(trigger).toHaveFocus()
    await user.tab()
    expect(save).toHaveFocus()
    await user.click(save)
    expect(saves).toBe(1)
    await user.click(trigger)
    await user.click(screen.getByRole('button', { name: 'Детали' }))
    expect(modal).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(modal).toBeInTheDocument()
    expect(trigger).toHaveFocus()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await user.keyboard('{Escape}')
    expect(modal).toBeInTheDocument()
    expect(bar).toHaveAttribute('data-nudging')
  })

  it.each(['overlay', 'Escape', 'close button'])('blocks %s while dirty and closes after discard', async action => {
    const user = userEvent.setup()
    const Modal = kind === 'dialog' ? Dialog : Drawer
    const onClose = vi.fn()
    function Editor() {
      const [dirty, setDirty] = useState(true)
      return <Modal open onClose={onClose} title="Editor">
        <input aria-label="Draft" />
        <SaveBar open={dirty} onSave={vi.fn()} onDiscard={() => setDirty(false)} />
      </Modal>
    }
    const dismiss = async () => {
      if (action === 'Escape') await user.keyboard('{Escape}')
      else if (action === 'overlay') await user.click(document.querySelector(`[data-slot="${kind}-overlay"]`)!)
      else await user.click(screen.getByRole('button', { name: 'Закрыть' }))
    }

    render(<Editor />)
    const modal = screen.getByRole('dialog')
    await dismiss()
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole('complementary')).toHaveAttribute('data-nudging')
    expect(modal).toContainElement(document.activeElement as HTMLElement)
    await user.click(screen.getByRole('button', { name: 'Сбросить' }))
    await dismiss()
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('lets a nested confirmation close without nudging the parent', async () => {
    const user = userEvent.setup()
    function Editor() {
      const [confirm, setConfirm] = useState(false)
      return <>
        <button onClick={() => setConfirm(true)}>Confirm changes</button>
        <SaveBar open onSave={vi.fn()} />
        <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={vi.fn()}
          title="Confirmation" confirmLabel="Apply" />
      </>
    }
    render(<ModalHarness kind={kind}><Editor /></ModalHarness>)
    await user.click(screen.getByRole('button', { name: `Открыть ${kind}` }))
    for (const dismiss of ['Escape', 'overlay']) {
      await user.click(screen.getByRole('button', { name: 'Confirm changes' }))
      expect(screen.getByRole('dialog', { name: 'Confirmation' })).toBeInTheDocument()
      if (dismiss === 'Escape') await user.keyboard('{Escape}')
      else await user.click(Array.from(document.querySelectorAll('[data-slot="dialog-overlay"]')).at(-1)!)
      expect(screen.queryByRole('dialog', { name: 'Confirmation' })).not.toBeInTheDocument()
      expect(screen.getByRole('dialog', { name: 'Выдать доступ' })).toBeInTheDocument()
      expect(screen.getByRole('complementary')).not.toHaveAttribute('data-nudging')
    }
  })

  it.each([true, false])('keeps a native dialog draft in its own window with hotkey=%s', async hotkey => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    const onDiscard = vi.fn()

    function NativeEditor() {
      const [open, setOpen] = useState(false)
      const [dirty, setDirty] = useState(false)
      return <>
        <input aria-label="Внешнее поле" />
        <button type="button" onClick={() => setOpen(true)}>Открыть черновик</button>
        {/* jsdom does not implement showModal() and close(). */}
        <dialog open={open} aria-label="Черновик">
          <input aria-label="Поле черновика" onChange={() => setDirty(true)} />
          <button type="button" onClick={() => setOpen(false)}>Закрыть черновик</button>
          <SaveBar open={dirty} hotkey={hotkey} onSave={onSave} onDiscard={onDiscard} />
        </dialog>
      </>
    }

    render(<ModalHarness kind={kind}><NativeEditor /></ModalHarness>)
    await user.click(screen.getByRole('button', { name: `Открыть ${kind}` }))
    await user.click(screen.getByRole('button', { name: 'Открыть черновик' }))
    const nativeDialog = screen.getByRole('dialog', { name: 'Черновик' })
    await user.type(screen.getByRole('textbox', { name: 'Поле черновика' }), 'x')
    await user.keyboard('{Control>}s{/Control}{Meta>}s{/Meta}')
    expect(onSave).toHaveBeenCalledTimes(hotkey ? 2 : 0)

    const bar = screen.getByRole('complementary')
    expect(nativeDialog).toContainElement(bar)
    await user.click(screen.getByRole('button', { name: 'Сохранить' }))
    await user.click(screen.getByRole('button', { name: 'Сбросить' }))
    expect(onSave).toHaveBeenCalledTimes(hotkey ? 3 : 1)
    expect(onDiscard).toHaveBeenCalledOnce()

    await user.click(screen.getByRole('button', { name: 'Закрыть черновик' }))
    expect(nativeDialog).toContainElement(bar)
    expect(bar).not.toBeVisible()
    await user.click(screen.getByRole('textbox', { name: 'Внешнее поле' }))
    await user.keyboard('{Control>}s{/Control}{Meta>}s{/Meta}')
    expect(onSave).toHaveBeenCalledTimes(hotkey ? 3 : 1)
  })

  it.each([true, false])('honors closeOnOverlayClick=%s with the diff expanded', async closeOnOverlayClick => {
    const user = userEvent.setup()
    render(<ModalHarness kind={kind} closeOnOverlayClick={closeOnOverlayClick} preventCloseWhenDirty={false}>
      <SaveBar open onSave={() => {}} diff={<p>Детали изменения</p>} />
    </ModalHarness>)

    await user.click(screen.getByRole('button', { name: `Открыть ${kind}` }))
    await user.click(screen.getByRole('button', { name: 'Что изменится' }))
    const modal = screen.getByRole('dialog', { name: 'Выдать доступ' })
    await user.click(document.querySelector(`[data-slot="${kind}-overlay"]`)!)
    if (closeOnOverlayClick) {
      await waitFor(() => expect(modal).not.toBeInTheDocument())
    } else {
      expect(modal).toBeInTheDocument()
      expect(screen.getByRole('region')).toBeVisible()
    }
  })
})

describe.each([false, true, null])('modal geometry with reduced motion %s', (reduced) => {
  it.each<ModalKind>(['dialog', 'drawer'])('keeps %s anchored and preserves focus during the reveal', async (kind) => {
    motionPreference.reduced = reduced
    render(<ModalHarness kind={kind} />)
    const opener = screen.getByRole('button', { name: `Открыть ${kind}` })

    opener.focus()
    fireEvent.click(opener)
    const modal = screen.getByRole('dialog', { name: 'Выдать доступ' })
    if (kind === 'dialog') {
      expect(modal).toHaveClass('fixed', 'inset-0', 'm-auto')
    } else {
      expect(modal).toHaveClass('right-0', 'top-0', 'w-[480px]', 'max-w-full')
    }
    expect(modal.style.height).toBe('')
    expect(modal.style.width).toBe('')
    const overlay = document.querySelector<HTMLElement>(`[data-slot="${kind}-overlay"]`)!
    const panel = modal.querySelector<HTMLElement>(`[data-slot="${kind}-panel"]`)!
    expect(overlay).toHaveClass('backdrop-blur-[2px]')
    if (reduced) expect(overlay.style.opacity).toBe('1')
    else expect(Number(overlay.style.opacity)).toBeCloseTo(0, 2)
    expect(panel.style.opacity).toBe(overlay.style.opacity)
    expect(screen.getByRole('button', { name: 'Первый контрол' })).toHaveFocus()

    const restoreFocus = vi.spyOn(opener, 'focus')
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    expect(modal).not.toBeInTheDocument()
    expect(overlay).not.toBeInTheDocument()
    expect(opener).toHaveFocus()
    expect(restoreFocus).toHaveBeenCalledWith({ preventScroll: true })
    const exit = document.querySelector(`[data-slot="${kind}-exit"]`)
    if (reduced) expect(exit).toBeNull()
    else {
      expect(exit).toHaveAttribute('inert')
      const next = screen.getByRole('link', { name: 'Фоновая ссылка' })
      next.focus()
      await waitFor(() => expect(exit).not.toBeInTheDocument())
      expect(next).toHaveFocus()
    }
    restoreFocus.mockRestore()
  })
})

describe('dialog responsive layout', () => {
  it('lets a contained body own its scroll region without changing focus or close behavior', async () => {
    function ContainedDialog() {
      const [open, setOpen] = useState(false)
      return <>
        <button type="button" onClick={() => setOpen(true)}>Выбрать пользователя</button>
        <Dialog open={open} onClose={() => setOpen(false)} title="Привязка" size="wide" height="viewport" bodyLayout="contained" footer={<button type="button">Подтвердить</button>}>
          <div className="flex min-h-0 flex-1">
            <div className="min-h-0 flex-1 overflow-y-auto" role="list"><button type="button">Пользователь</button></div>
            <button type="button">Режим</button>
          </div>
        </Dialog>
      </>
    }
    const user = userEvent.setup()
    render(<ContainedDialog />)
    const opener = screen.getByRole('button', { name: 'Выбрать пользователя' })
    await user.click(opener)
    const dialog = screen.getByRole('dialog', { name: 'Привязка' })
    const body = dialog.querySelector('[data-slot="dialog-body"]')
    expect(body).not.toHaveClass('overflow-y-auto')
    expect(screen.getByRole('list')).toHaveClass('overflow-y-auto')
    expect(screen.getByRole('button', { name: 'Пользователь' })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Режим' })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Подтвердить' })).toHaveFocus()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(opener).toHaveFocus())
  })

  it('keeps a single scroll body below the height limit and a persistent optional footer', () => {
    render(
      <Dialog
        open
        onClose={() => undefined}
        title="Редактировать подключение"
        footer={<button type="button">Сохранить</button>}
      >
        <button type="button">Поле формы</button>
      </Dialog>,
    )

    const dialog = screen.getByRole('dialog', { name: 'Редактировать подключение' })
    expect(dialog).toHaveClass(
      'flex',
      'max-h-[calc(100dvh-2rem)]',
      'flex-col',
    )

    const body = dialog.querySelector('[data-slot="dialog-body"]')
    expect(body).toHaveClass('min-h-0', 'flex-1', 'overflow-y-auto')

    const footer = dialog.querySelector('[data-slot="dialog-footer"]')
    expect(footer).toHaveClass('shrink-0', 'border-t')
    expect(footer).toContainElement(screen.getByRole('button', { name: 'Сохранить' }))
    expect(body).not.toContainElement(screen.getByRole('button', { name: 'Сохранить' }))
  })
})

it.each([
  [undefined, 'w-[480px]'],
  ['medium', 'w-[600px]'],
  ['wide', 'w-[720px]'],
] as const)('uses the requested responsive drawer width for size=%s', (size, width) => {
  render(<Drawer open onClose={() => {}} title="Details" size={size}>Content</Drawer>)
  expect(screen.getByRole('dialog')).toHaveClass(width, 'max-w-full')
})

describe('drawer optional footer', () => {
  it('skips the disabled copy tooltip trigger on keyboard open and keeps it tabbable', async () => {
    const user = userEvent.setup()
    function Fixture() {
      const [open, setOpen] = useState(false)
      return <>
        <button type="button" onClick={() => setOpen(true)}>Open details</button>
        <Drawer open={open} onClose={() => setOpen(false)} title="Details">
          <CopyButton disabled value="sample-1" label="Copy identifier" />
          <button type="button">Continue</button>
        </Drawer>
      </>
    }
    render(<Fixture />)
    await user.tab()
    expect(screen.getByRole('button', { name: 'Open details' })).toHaveFocus()
    await user.keyboard('{Enter}')
    const copyTrigger = screen.getByRole('button', { name: 'Copy identifier' }).parentElement
    await waitFor(() => expect(screen.getByRole('button', { name: 'Continue' })).toHaveFocus())
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    await user.tab({ shift: true })
    expect(copyTrigger).toHaveFocus()
  })

  it.each([false, true])('skips copy on open and keeps it tabbable with footer=%s', async withFooter => {
    const user = userEvent.setup()
    render(
      <Drawer open onClose={() => {}} title="Details"
        footer={withFooter ? <button type="button">Continue</button> : undefined}>
        <CopyButton value="sample-1" label="Copy identifier" />
      </Drawer>,
    )
    const copy = screen.getByRole('button', { name: 'Copy identifier' })
    expect(copy).toHaveAttribute('data-slot', 'copy-button')
    await waitFor(() => expect(
      withFooter ? screen.getByRole('button', { name: 'Continue' }) : screen.getByRole('dialog'),
    ).toHaveFocus())
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    if (withFooter) {
      await user.tab({ shift: true })
    } else {
      await user.tab()
      expect(screen.getByRole('button', { name: 'Закрыть' })).toHaveFocus()
      await user.tab()
    }
    expect(copy).toHaveFocus()
  })

  it.each([false, true])('preserves the scroll body and focus contract with footer=%s', async withFooter => {
    const user = userEvent.setup()
    render(<Drawer open onClose={() => {}} title="Права" footer={withFooter ? <button type="button">Подтвердить</button> : undefined}>
      <button type="button">Поле формы</button>
    </Drawer>)
    const drawer = screen.getByRole('dialog', { name: 'Права' })
    const body = drawer.querySelector('[data-slot="drawer-body"]')
    expect(body).toContainElement(screen.getByRole('button', { name: 'Поле формы' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Поле формы' })).toHaveFocus())
    const footer = drawer.querySelector('[data-slot="drawer-footer"]')
    if (withFooter) {
      expect(footer).toContainElement(screen.getByRole('button', { name: 'Подтвердить' }))
      expect(body).not.toContainElement(screen.getByRole('button', { name: 'Подтвердить' }))
      await user.tab()
      expect(screen.getByRole('button', { name: 'Подтвердить' })).toHaveFocus()
    } else {
      expect(footer).toBeEmptyDOMElement()
      await user.tab()
      expect(screen.getByRole('button', { name: 'Закрыть' })).toHaveFocus()
    }
  })

  it('supports left-edge drawer anchoring alongside default right side', () => {
    const { rerender } = render(
      <Drawer open onClose={() => {}} title="Навигация">
        <span>Контент</span>
      </Drawer>,
    )
    const rightDrawer = screen.getByRole('dialog', { name: 'Навигация' })
    expect(rightDrawer).toHaveAttribute('data-side', 'right')
    expect(rightDrawer).toHaveClass('right-0', 'top-0')
    expect(rightDrawer).not.toHaveClass('left-0')

    rerender(
      <Drawer open onClose={() => {}} side="left" title="Навигация">
        <span>Контент</span>
      </Drawer>,
    )
    const leftDrawer = screen.getByRole('dialog', { name: 'Навигация' })
    expect(leftDrawer).toHaveAttribute('data-side', 'left')
    expect(leftDrawer).toHaveClass('left-0', 'top-0')
    expect(leftDrawer).not.toHaveClass('right-0')
  })
})

it.each<ModalKind>(['dialog', 'drawer'])('returns focus to the keep-open toast that launched the %s', async kind => {
  const user = userEvent.setup()
  const Surface = kind === 'dialog' ? Dialog : Drawer

  function Harness() {
    const toast = useToast()
    const [open, setOpen] = useState(false)
    return <>
      <button onClick={() => toast.show({
        title: 'Отчет готов', duration: null,
        action: { label: 'Настроить', keepOpen: true, onAct: () => setOpen(true) },
      })}>Показать уведомление</button>
      <Surface open={open} title="Настройки" onClose={() => setOpen(false)}>
        <button>Редактировать</button>
      </Surface>
    </>
  }

  render(<ToastProvider><Harness /></ToastProvider>)
  await user.click(screen.getByRole('button', { name: 'Показать уведомление' }))
  const trigger = screen.getByRole('button', { name: 'Настроить' })
  trigger.focus()
  await user.keyboard('{Enter}')
  expect(screen.getByRole('button', { name: 'Редактировать' })).toHaveFocus()
  await user.keyboard('{Escape}')
  await waitFor(() => expect(trigger).toHaveFocus())
})

it.each<ModalKind>(['dialog', 'drawer'])('restores focus inside the parent %s when a nested confirmation loses its toast opener', async kind => {
  const user = userEvent.setup()
  const Surface = kind === 'dialog' ? Dialog : Drawer

  function Harness() {
    const toast = useToast()
    const [open, setOpen] = useState(false)
    const [nested, setNested] = useState(false)
    return <>
      <button onClick={() => toast.show({
        id: 'report', title: 'Отчет готов', duration: null,
        actions: [
          { label: 'Настроить', keepOpen: true, onAct: () => setOpen(true) },
          { label: 'Подтвердить', keepOpen: true, onAct: () => setNested(true) },
        ],
      })}>Показать уведомление</button>
      <Surface open={open} title="Настройки" onClose={() => setOpen(false)}>
        <button>Редактировать</button>
      </Surface>
      <ConfirmDialog open={nested} title="Подтверждение" confirmLabel="Готово"
        onConfirm={() => setNested(false)} onClose={() => setNested(false)}>
        <button onClick={() => toast.dismiss('report')}>Убрать уведомление</button>
      </ConfirmDialog>
    </>
  }

  render(<ToastProvider><Harness /></ToastProvider>)
  await user.click(screen.getByRole('button', { name: 'Показать уведомление' }))
  screen.getByRole('button', { name: 'Настроить' }).focus()
  await user.keyboard('{Enter}')
  const opener = screen.getByRole('button', { name: 'Подтвердить' })
  opener.focus()
  await user.keyboard('{Enter}')
  await user.click(screen.getByRole('button', { name: 'Убрать уведомление' }))
  await waitFor(() => expect(opener).not.toBeInTheDocument())
  await user.keyboard('{Escape}')
  await waitFor(() => expect(screen.getByRole('button', { name: 'Редактировать' })).toHaveFocus())
})
