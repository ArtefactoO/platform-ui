import { Modal as HeroModal } from '@heroui/react/modal'
import { createI18n } from '@sintezza/platform-ui-core/i18n'
import { createEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createRef, useState } from 'react'
import { axe } from 'vitest-axe'
import { Dialog } from './dialog'
import { Drawer } from './drawer'
import { SaveBar, SaveBarGroup } from './save-bar'

describe('SaveBar', () => {
  it('показывается при открытии и уходит после закрытия', async () => {
    const onSave = vi.fn()
    const { rerender } = render(<SaveBar open={false} onSave={onSave} />)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    rerender(<SaveBar open onSave={onSave} />)
    expect(screen.getByRole('status')).toHaveTextContent('Есть несохраненные изменения')
    rerender(<SaveBar open={false} onSave={onSave} />)
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())
  })

  it('вызывает переданные действия и отображает замену текста и дополнительный статус', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    const onDiscard = vi.fn()
    render(<SaveBar
      open
      onSave={onSave}
      onDiscard={onDiscard}
      message={<strong>Изменены уведомления</strong>}
      saveLabel="Применить"
      discardLabel="Отменить"
      extra={<span>3 правила</span>}
      className="save-notifications"
    />)
    await user.click(screen.getByRole('button', { name: 'Применить' }))
    await user.click(screen.getByRole('button', { name: 'Отменить' }))
    expect(onSave).toHaveBeenCalledOnce()
    expect(onDiscard).toHaveBeenCalledOnce()
    expect(screen.getByRole('status')).toHaveTextContent('Изменены уведомления')
    expect(screen.getByRole('complementary')).toHaveClass('save-notifications')
    expect(screen.getByText('3 правила')).toBeInTheDocument()
  })

  it('блокирует кнопки и показывает индикатор сохранения', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    const onDiscard = vi.fn()
    const { rerender } = render(<SaveBar open saving onSave={onSave} onDiscard={onDiscard} />)
    const save = screen.getByRole('button', { name: 'Сохранить' })
    const discard = screen.getByRole('button', { name: 'Сбросить' })
    expect(save).toBeDisabled()
    expect(discard).toBeDisabled()
    expect(save).toHaveAttribute('aria-busy', 'true')
    expect(save.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    await user.click(save)
    await user.click(discard)
    expect(onSave).not.toHaveBeenCalled()
    expect(onDiscard).not.toHaveBeenCalled()

    rerender(<SaveBar open disabled onSave={onSave} onDiscard={onDiscard} />)
    expect(save).toBeDisabled()
    expect(discard).toBeDisabled()
    expect(save).not.toHaveAttribute('aria-busy')
    expect(save.querySelector('svg')).not.toBeInTheDocument()
  })

  it('обозначает сочетание клавиш и не добавляет сброс без обработчика', () => {
    render(<SaveBar open onSave={vi.fn()} shortcut="⌘S" aria-keyshortcuts="Meta+S" />)
    const save = screen.getByRole('button', { name: 'Сохранить' })
    expect(save.querySelector('kbd')).toHaveTextContent('⌘S')
    expect(save).toHaveAttribute('aria-keyshortcuts', 'Meta+S')
    expect(screen.queryByRole('button', { name: 'Сбросить' })).not.toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('оформляет опасное действие и выключает оба сочетания сохранения', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    const { rerender } = render(<SaveBar open hotkey onSave={onSave} />)
    const save = screen.getByRole('button', { name: 'Сохранить' })
    expect(screen.getByRole('complementary')).toHaveAttribute('data-tone', 'default')
    expect(save.querySelector('kbd')).toBeInTheDocument()

    rerender(<SaveBar open hotkey tone="danger" onSave={onSave} />)
    expect(screen.getByRole('complementary')).toHaveAttribute('data-tone', 'danger')
    expect(save).toHaveClass('button--danger-soft')
    expect(save).not.toHaveAttribute('aria-keyshortcuts')
    expect(save.querySelector('kbd')).not.toBeInTheDocument()
    for (const modifier of [{ ctrlKey: true }, { metaKey: true }]) {
      expect(fireEvent.keyDown(save, { key: 's', ...modifier })).toBe(true)
    }
    expect(onSave).not.toHaveBeenCalled()

    rerender(<SaveBar open hotkey tone="danger" onSave={onSave} shortcut="⌘D" />)
    expect(save.querySelector('kbd')).toHaveTextContent('⌘D')
    await user.click(save)
    expect(onSave).toHaveBeenCalledOnce()
  })

  it.each([
    ['ru', 'Есть несохраненные изменения', 'Сохранить', 'Сбросить'],
    ['en', 'Unsaved changes', 'Save', 'Discard'],
  ] as const)('локализует подписи на %s', (defaultLanguage, message, save, discard) => {
    const { Provider } = createI18n({}, { storageKey: 'save-bar-test-language-' + defaultLanguage, defaultLanguage })
    render(<Provider><SaveBar open onSave={vi.fn()} onDiscard={vi.fn()} /></Provider>)
    expect(screen.getByRole('status')).toHaveTextContent(message)
    expect(screen.getByRole('button', { name: save })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: discard })).toBeInTheDocument()
  })
})

describe('Причина изменения в SaveBar', () => {
  it.each([
    ['внешняя блокировка', true, 'Готово', false],
    ['пробельная причина', false, ' \t ', false],
    ['ошибка валидации', false, 'Готово', true],
  ] as const)('блокирует только сохранение: %s', async (_label, saveDisabled, value, invalid) => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    const onDiscard = vi.fn()
    const reason = { value, onChange: vi.fn(), required: true, invalid }
    const { rerender } = render(<SaveBar open hotkey saveDisabled={saveDisabled} reason={reason}
      onSave={onSave} onDiscard={onDiscard} />)
    const input = screen.getByRole('textbox', { name: 'Причина изменения' })
    const save = screen.getByRole('button', { name: 'Сохранить' })
    expect(input).toHaveAttribute('aria-required', 'true')
    expect(input.getAttribute('aria-invalid')).toBe(invalid ? 'true' : null)
    expect(input).toHaveAttribute('placeholder', 'Укажите причину (обязательно)')
    expect(input).toBeEnabled()
    expect(save).toBeDisabled()
    await user.click(save)
    await user.click(input)
    expect(fireEvent.keyDown(input, { key: 'Enter' })).toBe(false)
    for (const modifier of [{ ctrlKey: true }, { metaKey: true }]) {
      expect(fireEvent.keyDown(input, { key: 's', ...modifier })).toBe(true)
    }
    expect(onSave).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Сбросить' }))
    expect(onDiscard).toHaveBeenCalledOnce()

    rerender(<SaveBar open hotkey reason={{ ...reason, value: 'Готово', invalid: false }}
      onSave={onSave} onDiscard={onDiscard} />)
    expect(save).toBeEnabled()
    expect(fireEvent.keyDown(input, { key: 's', ctrlKey: true })).toBe(false)
    expect(onSave).toHaveBeenCalledOnce()
  })

  it('учитывает saveDisabled без поля причины', () => {
    const onSave = vi.fn()
    render(<SaveBar open hotkey saveDisabled onSave={onSave} />)
    expect(screen.getByRole('button', { name: 'Сохранить' })).toBeDisabled()
    expect(fireEvent.keyDown(document.body, { key: 's', ctrlKey: true })).toBe(true)
    expect(onSave).not.toHaveBeenCalled()
  })

  it('сохраняет необязательный комментарий по Enter без отправки формы', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    const onSubmit = vi.fn(event => event.preventDefault())
    const onChange = vi.fn()
    render(<form onSubmit={onSubmit}>
      <button type="submit">Отправить форму</button>
      <SaveBar open onSave={onSave} reason={{
        value: '', onChange, id: 'comment', label: 'Комментарий', placeholder: 'Необязательно', maxLength: 10,
      }} />
    </form>)
    const input = screen.getByRole('textbox', { name: 'Комментарий' })
    expect(input).toHaveAttribute('id', 'comment')
    expect(input).toHaveAttribute('maxlength', '10')
    expect(input).toHaveAttribute('placeholder', 'Необязательно')
    fireEvent.change(input, { target: { value: 'Текст' } })
    expect(onChange).toHaveBeenCalledWith('Текст')
    await user.click(input)
    expect(fireEvent.keyDown(input, { key: 'ArrowLeft' })).toBe(true)
    const canceledEnter = createEvent.keyDown(input, { key: 'Enter' })
    canceledEnter.preventDefault()
    fireEvent(input, canceledEnter)
    expect(onSave).not.toHaveBeenCalled()
    await user.keyboard('{Enter}')
    expect(onSave).toHaveBeenCalledOnce()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  describe.each([
    ['обычный режим', {}, { value: 'Готово' }, 1],
    ['опасное действие', { tone: 'danger' }, { value: 'Готово' }, 0],
    ['внешняя блокировка', { saveDisabled: true }, { value: 'Готово' }, 0],
    ['пробельная причина', {}, { value: ' \t ', required: true }, 0],
    ['ошибка валидации', {}, { value: 'Готово', invalid: true }, 0],
  ] as const)('Enter в форме: %s', (_label, props, reason, savesPerPress) => {
    function renderForm() {
      const onSave = vi.fn()
      const onSubmit = vi.fn(event => event.preventDefault())
      render(<form onSubmit={onSubmit}>
        <button type="submit">Отправить форму</button>
        <SaveBar open onSave={onSave} reason={{ ...reason, onChange: vi.fn() }} {...props} />
      </form>)
      const input = screen.getByRole('textbox')
      expect(input.closest('form')).toContainElement(screen.getByRole('button', { name: 'Отправить форму' }))
      input.focus()
      return { input, onSave, onSubmit }
    }

    it.each([
      ['Shift', { shiftKey: true }],
      ['Ctrl', { ctrlKey: true }],
      ['Alt', { altKey: true }],
      ['Meta', { metaKey: true }],
      ['IME', { isComposing: true }],
    ] as const)('отменяет Enter при %s без сохранения и отправки формы', (_kind, modifiers) => {
      const { input, onSave, onSubmit } = renderForm()
      const enter = createEvent.keyDown(input, { key: 'Enter', ...modifiers })
      fireEvent(input, enter)
      expect(enter.defaultPrevented).toBe(true)
      expect(onSave).not.toHaveBeenCalled()
      expect(onSubmit).not.toHaveBeenCalled()
    })

    it('отменяет удержание Enter и учитывает следующее отдельное нажатие', () => {
      const { input, onSave, onSubmit } = renderForm()
      expect(fireEvent.keyDown(input, { key: 'Enter', repeat: false })).toBe(false)
      expect(fireEvent.keyDown(input, { key: 'Enter', repeat: true })).toBe(false)
      expect(onSave).toHaveBeenCalledTimes(savesPerPress)
      expect(onSubmit).not.toHaveBeenCalled()

      fireEvent.keyUp(input, { key: 'Enter' })
      expect(fireEvent.keyDown(input, { key: 'Enter', repeat: false })).toBe(false)
      expect(onSave).toHaveBeenCalledTimes(2 * savesPerPress)
      expect(onSubmit).not.toHaveBeenCalled()
    })
  })

  it.each(['disabled', 'saving', 'reason.disabled'] as const)('выключает поле при %s', flag => {
    render(<SaveBar open disabled={flag === 'disabled'} saving={flag === 'saving'} onSave={vi.fn()}
      reason={{ value: 'Готово', onChange: vi.fn(), disabled: flag === 'reason.disabled' }} />)
    expect(screen.getByRole('textbox')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Сохранить' }).hasAttribute('disabled')).toBe(flag !== 'reason.disabled')
  })

  it.each([Dialog, Drawer])('показывает подсказку в портале и требует явного действия в danger', async Modal => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    const onClose = vi.fn()
    render(<Modal open title="Редактор" onClose={onClose}>
      <SaveBar open hotkey tone="danger" onSave={onSave} diff={<p>Подробности</p>}
        reason={{ value: 'Устарело', onChange: vi.fn(), hint: 'Укажите причину удаления' }} />
    </Modal>)
    const modal = screen.getByRole('dialog')
    const input = screen.getByRole('textbox')
    expect(input.closest('[data-slot="modal-save-bar"]')).toBeInTheDocument()
    expect(modal).toContainElement(input)
    await user.click(input)
    expect(fireEvent.keyDown(input, { key: 'Enter' })).toBe(false)
    expect(fireEvent.keyDown(input, { key: 's', ctrlKey: true })).toBe(true)
    expect(onSave).not.toHaveBeenCalled()
    await user.tab()
    const hint = screen.getByRole('button', { name: 'Подсказка к причине изменения' })
    expect(hint).toHaveFocus()
    const tooltip = await screen.findByRole('tooltip')
    expect(modal).toContainElement(tooltip)
    expect(hint).toHaveAccessibleDescription('Укажите причину удаления')
    await user.click(screen.getByRole('button', { name: 'Что изменится' }))
    await user.click(input)
    await user.keyboard('{Escape}')
    expect(screen.getByRole('button', { name: 'Что изменится' })).toHaveFocus()
    expect(onClose).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Сохранить' }))
    expect(onSave).toHaveBeenCalledOnce()
    await user.click(input)
    await user.keyboard('{Escape}')
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole('complementary')).toHaveAttribute('data-nudging')
  })

  it('оставляет причину и подсказку внутри вложенного нативного диалога', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    render(<Dialog open title="Редактор" onClose={vi.fn()}>
      <dialog open aria-label="Вложенный диалог">
        <SaveBar open hotkey onSave={onSave}
          reason={{ value: 'Готово', onChange: vi.fn(), hint: 'Краткое пояснение' }} />
      </dialog>
    </Dialog>)
    const modal = within(screen.getByRole('dialog', { name: 'Вложенный диалог' }))
    const input = modal.getByRole('textbox')
    await user.click(input)
    await user.keyboard('{Enter}')
    expect(onSave).toHaveBeenCalledOnce()
    await user.tab()
    expect(modal.getByRole('button', { name: 'Подсказка к причине изменения' })).toHaveFocus()
    expect(await modal.findByRole('tooltip')).toHaveTextContent('Краткое пояснение')
  })
})

describe('SaveBar с предпросмотром изменений', () => {
  it('показывает положительные счетчики и убирает группу при нулевых значениях', () => {
    const onSave = vi.fn()
    const { rerender } = render(<SaveBar open onSave={onSave} counts={{ add: 2, change: 1, remove: 3 }} />)
    const add = screen.getByText('+2')
    const change = screen.getByText('~1')
    const remove = screen.getByText('-3')
    expect(add).toHaveClass('text-ok')
    expect(change).toHaveClass('text-warn')
    expect(remove).toHaveClass('text-danger')
    expect(add.parentElement).toHaveClass('tabular-nums')

    rerender(<SaveBar open onSave={onSave} counts={{ change: 0, remove: -2 }} />)
    expect(screen.getByRole('status').querySelector('.tabular-nums')).toBeNull()
  })

  it('переключает панель кнопкой и сбрасывает ее при закрытии плашки', async () => {
    const user = userEvent.setup()
    const props = { onSave: vi.fn(), diff: <p>Таймаут с 15 до 30</p>, extra: 'Конфигурация' }
    const { rerender } = render(<SaveBar open {...props} />)
    const trigger = screen.getByRole('button', { name: 'Что изменится' })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByText('Конфигурация')).toBeInTheDocument()

    await user.click(trigger)
    const panel = screen.getByRole('region', { name: 'Что изменится' })
    expect(panel).toHaveAttribute('id', trigger.getAttribute('aria-controls'))
    expect(panel).toHaveTextContent('Таймаут с 15 до 30')
    expect(trigger).toHaveAttribute('aria-expanded', 'true')

    await user.click(trigger)
    expect(panel).not.toBeVisible()
    await user.click(trigger)
    rerender(<SaveBar open={false} {...props} />)
    rerender(<SaveBar open {...props} />)
    expect(screen.getByRole('button', { name: 'Что изменится' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('region', { name: 'Что изменится' })).not.toBeInTheDocument()

    rerender(<SaveBar open saving {...props} />)
    expect(screen.getByRole('button', { name: 'Что изменится' })).toBeDisabled()
  })

  it.each([Dialog, Drawer])('сначала закрывает панель по Escape внутри %s и возвращает фокус', async (Modal) => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(
      <Modal open onClose={onClose} title="Редактор">
        <SaveBar open onSave={vi.fn()} diff={<button type="button">Детали поля</button>} />
      </Modal>,
    )
    const trigger = screen.getByRole('button', { name: 'Что изменится' })
    await user.click(trigger)
    await user.tab()
    expect(screen.getByRole('button', { name: 'Детали поля' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(onClose).not.toHaveBeenCalled()
    expect(trigger).toHaveFocus()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await user.keyboard('{Escape}')
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole('complementary')).toHaveAttribute('data-nudging')
  })

  it('показывает слот статуса и блокирует только сброс', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    const onDiscard = vi.fn()
    render(<SaveBar open onSave={onSave} onDiscard={onDiscard} discardDisabled status={<span role="alert">Конфликт версий</span>} />)
    const discard = screen.getByRole('button', { name: 'Сбросить' })
    expect(screen.getByRole('alert')).toHaveTextContent('Конфликт версий')
    expect(discard).toBeDisabled()
    await user.click(discard)
    await user.click(screen.getByRole('button', { name: 'Сохранить' }))
    expect(onDiscard).not.toHaveBeenCalled()
    expect(onSave).toHaveBeenCalledOnce()
  })

  it('проходит axe с закрытой и раскрытой панелью', async () => {
    const user = userEvent.setup()
    const { container } = render(<SaveBar open onSave={vi.fn()} diff={<p>Новое значение</p>} counts={{ add: 1 }} />)
    expect((await axe(container)).violations).toEqual([])
    await user.click(screen.getByRole('button', { name: /Что изменится/ }))
    expect((await axe(container)).violations).toEqual([])
  })
})

describe('Хоткей SaveBar', () => {
  it('принимает Ctrl и Meta в полях ближайшей формы, показывает подсказку и ARIA', () => {
    const onSave = vi.fn()
    render(
      <>
        <form>
          <input aria-label="В форме" />
          <SaveBar open hotkey onSave={onSave} />
        </form>
        <input aria-label="Вне формы" />
      </>,
    )
    const save = screen.getByRole('button', { name: 'Сохранить' })
    expect(save).toHaveAttribute('aria-keyshortcuts', 'Control+S Meta+S')
    expect(save.querySelector('kbd')).toHaveTextContent(/Ctrl\+S|⌘S/)
    const input = screen.getByRole('textbox', { name: 'В форме' })
    expect(fireEvent.keyDown(input, { key: 's', ctrlKey: true })).toBe(false)
    expect(fireEvent.keyDown(input, { key: 's', metaKey: true })).toBe(false)
    expect(fireEvent.keyDown(input, { key: 'S', metaKey: true, shiftKey: true })).toBe(true)
    expect(fireEvent.keyDown(input, { key: 's', ctrlKey: true, repeat: true })).toBe(true)
    expect(fireEvent.keyDown(screen.getByRole('textbox', { name: 'Вне формы' }), { key: 's', ctrlKey: true })).toBe(true)
    expect(onSave).toHaveBeenCalledTimes(2)
  })

  it('учитывает внешнюю область и сохраняет явную подсказку', () => {
    const scope = createRef<HTMLFormElement>()
    const onSave = vi.fn()
    render(
      <>
        <form ref={scope}><input aria-label="Внешняя форма" /></form>
        <SaveBar open hotkey scopeRef={scope} shortcut="Сочетание" aria-keyshortcuts="Meta+S" onSave={onSave} />
      </>,
    )
    const save = screen.getByRole('button', { name: 'Сохранить' })
    expect(save).toHaveAttribute('aria-keyshortcuts', 'Meta+S')
    expect(save.querySelector('kbd')).toHaveTextContent('Сочетание')
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Внешняя форма' }), { key: 's', metaKey: true })
    expect(onSave).toHaveBeenCalledOnce()
  })

  it('регистрируется только у открытой активной плашки по явному запросу', () => {
    const onSave = vi.fn()
    const shortcut = () => fireEvent.keyDown(document.body, { key: 's', ctrlKey: true })
    const { rerender } = render(<SaveBar open onSave={onSave} shortcut="Ctrl+S" />)
    expect(shortcut()).toBe(true)
    rerender(<SaveBar open hotkey disabled onSave={onSave} />)
    expect(shortcut()).toBe(true)
    rerender(<SaveBar open hotkey saving onSave={onSave} />)
    expect(shortcut()).toBe(true)
    rerender(<SaveBar open hotkey onSave={onSave} />)
    expect(shortcut()).toBe(false)
    rerender(<SaveBar open={false} hotkey onSave={onSave} />)
    expect(shortcut()).toBe(true)
    expect(onSave).toHaveBeenCalledOnce()
  })

  it('пропускает скрытые и inert-области и учитывает активный диалог', () => {
    const handlePageSave = vi.fn()
    const handleDialogSave = vi.fn()
    const shortcut = (target: HTMLElement = document.body) => fireEvent.keyDown(target, { key: 's', metaKey: true })
    const pageBar = <SaveBar open hotkey onSave={handlePageSave} />
    const { rerender } = render(<div hidden>{pageBar}</div>)
    expect(shortcut()).toBe(true)
    rerender(<div inert>{pageBar}</div>)
    expect(shortcut()).toBe(true)
    rerender(<div style={{ display: 'none' }}>{pageBar}</div>)
    expect(shortcut()).toBe(true)
    rerender(
      <div>
        {pageBar}
        <dialog open aria-label="Диалог с сохранением">
          <SaveBar open hotkey onSave={handleDialogSave} />
        </dialog>
      </div>,
    )
    expect(shortcut(screen.getByRole('dialog'))).toBe(false)
    expect(handlePageSave).not.toHaveBeenCalled()
    expect(handleDialogSave).toHaveBeenCalledOnce()
  })
})

describe('SaveBar рядом с немодальной панелью', () => {
  it('обрабатывает сочетания в области фокуса, включая страницу за Drawer', async () => {
    const user = userEvent.setup()
    const pageSave = vi.fn()
    const drawerSave = vi.fn()
    render(<>
      <input aria-label="Поле страницы" />
      <SaveBar open hotkey message="Изменения страницы" onSave={pageSave} diff={<p>Детали страницы</p>} />
      <section role="dialog" aria-label="Редактор">
        <input aria-label="Поле панели" />
        <SaveBar open hotkey message="Изменения панели" onSave={drawerSave} diff={<p>Детали панели</p>} />
      </section>
    </>)

    const drawer = screen.getByRole('dialog', { name: 'Редактор' })
    expect(drawer).not.toHaveAttribute('aria-modal')
    const pageTrigger = screen.getByRole('button', { name: 'Изменения страницы' })
    const drawerTrigger = screen.getByRole('button', { name: 'Изменения панели' })
    await user.click(pageTrigger)
    await user.click(drawerTrigger)

    const pressSaveKeys = async (label: string) => {
      const field = screen.getByRole('textbox', { name: label })
      await user.click(field)
      expect(field).toHaveFocus()
      expect(fireEvent.keyDown(field, { key: 's', ctrlKey: true })).toBe(false)
      expect(fireEvent.keyDown(field, { key: 's', metaKey: true })).toBe(false)
    }

    await pressSaveKeys('Поле страницы')
    expect(pageSave).toHaveBeenCalledTimes(2)
    expect(drawerSave).not.toHaveBeenCalled()
    await user.keyboard('{Escape}')
    expect(pageTrigger).toHaveAttribute('aria-expanded', 'false')
    expect(pageTrigger).toHaveFocus()
    expect(drawerTrigger).toHaveAttribute('aria-expanded', 'true')

    await pressSaveKeys('Поле панели')
    expect(drawerSave).toHaveBeenCalledTimes(2)
    await user.keyboard('{Escape}')
    expect(drawerTrigger).toHaveAttribute('aria-expanded', 'false')
    expect(drawerTrigger).toHaveFocus()
    expect(pageSave).toHaveBeenCalledTimes(2)
  })
})

describe('SaveBar в стопке диалогов', () => {
  it('передает клавиши внешнему диалогу, когда он активен поверх вложенного SaveBar', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    render(
      <dialog open aria-label="Внешний" onKeyDown={event => {
        // jsdom does not implement native dialog dismissal.
        if (event.key === 'Escape' && !event.defaultPrevented) event.currentTarget.open = false
      }}>
        <input aria-label="Поле внешнего диалога" />
        <dialog open aria-label="Вложенный">
          <SaveBar open hotkey onSave={onSave} diff={<p>Детали изменения</p>} />
        </dialog>
      </dialog>,
    )
    const outer = screen.getByRole('dialog', { name: 'Внешний' })
    const inner = screen.getByRole('dialog', { name: 'Вложенный' })
    const trigger = screen.getByRole('button', { name: 'Что изменится' })
    const outerInput = screen.getByRole('textbox', { name: 'Поле внешнего диалога' })
    await user.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    outerInput.focus()
    expect(outerInput).toHaveFocus()

    for (const target of [outerInput, document.body]) {
      expect(fireEvent.keyDown(target, { key: 's', ctrlKey: true })).toBe(true)
      expect(fireEvent.keyDown(target, { key: 's', metaKey: true })).toBe(true)
    }
    expect(onSave).not.toHaveBeenCalled()
    expect(fireEvent.keyDown(outerInput, { key: 'Escape' })).toBe(true)
    expect(outer).not.toHaveAttribute('open')
    expect(inner).toHaveAttribute('open')
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
  })

  it.each([
    { order: 'раньше', upperFirst: true },
    { order: 'позже', upperFirst: false },
  ])('не перехватывает клавиши, когда верхний диалог находится в DOM $order фонового', async ({ upperFirst }) => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    const upper = <dialog open aria-label="Верхний"><input aria-label="В верхнем диалоге" /></dialog>
    render(
      <>
        {upperFirst && upper}
        <dialog open aria-label="Фоновый">
          <SaveBar open hotkey onSave={onSave} diff={<p>Детали изменения</p>} />
        </dialog>
        {!upperFirst && upper}
      </>,
    )
    const trigger = screen.getByRole('button', { name: 'Что изменится' })
    const upperInput = screen.getByRole('textbox', { name: 'В верхнем диалоге' })
    await user.click(trigger)
    expect(trigger).toHaveFocus()
    expect(trigger).toHaveAttribute('aria-expanded', 'true')

    const expectKeysToPass = (target: HTMLElement) => {
      expect(fireEvent.keyDown(target, { key: 's', ctrlKey: true })).toBe(true)
      expect(fireEvent.keyDown(target, { key: 's', metaKey: true })).toBe(true)

      const escape = createEvent.keyDown(target, { key: 'Escape' })
      const onKeyDown = vi.fn()
      document.addEventListener('keydown', onKeyDown, { once: true })
      try {
        expect(fireEvent(target, escape)).toBe(true)
        expect(escape.defaultPrevented).toBe(false)
        expect(onKeyDown).toHaveBeenCalledWith(escape)
      } finally {
        document.removeEventListener('keydown', onKeyDown)
      }
      expect(onSave).not.toHaveBeenCalled()
      expect(trigger).toHaveAttribute('aria-expanded', 'true')
    }

    expectKeysToPass(upperInput)
    upperInput.focus()
    expect(upperInput).toHaveFocus()
    expectKeysToPass(document.body)
  })
})

describe('SaveBarGroup', () => {
  it('retains the last bar for its exit animation', async () => {
    const fixture = (open: boolean) => <SaveBarGroup><SaveBar open={open} onSave={vi.fn()} /></SaveBarGroup>
    const { rerender } = render(fixture(true))
    const bar = screen.getByRole('complementary')
    rerender(fixture(false))
    expect(bar).toBeInTheDocument()
    expect(bar).toHaveAttribute('inert')
    await waitFor(() => expect(bar).not.toBeInTheDocument())
  })

  it('выбирает последнюю открытую форму и переключается по фокусу или вводу', async () => {
    const user = userEvent.setup()
    const edit = createRef<HTMLFormElement>()
    const saveA = vi.fn()
    const saveB = vi.fn()
    const forms = (secondOpen: boolean) => (
      <SaveBarGroup>
        <form>
          <input aria-label="Первая форма" />
          <SaveBar open hotkey message="Первая" onSave={saveA}
            reason={{ value: '', required: true, onChange: vi.fn(), label: 'Причина первой формы' }} />
        </form>
        <form ref={edit}><input aria-label="Вторая форма" /></form>
        <SaveBar open={secondOpen} hotkey scopeRef={edit} message="Вторая" onSave={saveB} />
      </SaveBarGroup>
    )
    const { rerender } = render(forms(true))
    const first = screen.getByRole('textbox', { name: 'Первая форма' })
    const second = screen.getByRole('textbox', { name: 'Вторая форма' })
    expect(screen.getByRole('status')).toHaveTextContent('Вторая')
    expect(screen.queryByRole('textbox', { name: 'Причина первой формы' })).not.toBeInTheDocument()
    await user.click(first)
    expect(screen.getByRole('status')).toHaveTextContent('Первая')
    const reason = screen.getByRole('textbox', { name: 'Причина первой формы' })
    expect(fireEvent.keyDown(reason, { key: 'Enter' })).toBe(false)
    fireEvent.keyDown(first, { key: 's', ctrlKey: true })
    expect(saveA).not.toHaveBeenCalled()
    expect(saveB).not.toHaveBeenCalled()

    fireEvent.input(second, { target: { value: 'Изменение' } })
    expect(screen.getByRole('status')).toHaveTextContent('Вторая')
    fireEvent.keyDown(second, { key: 's', ctrlKey: true })
    expect(saveB).toHaveBeenCalledOnce()
    rerender(forms(false))
    expect(screen.getByRole('status')).toHaveTextContent('Первая')
    rerender(forms(true))
    expect(screen.getByRole('status')).toHaveTextContent('Вторая')
  })

  it('не координирует плашки вне группы', () => {
    render(
      <>
        <SaveBar open message="Первая" onSave={vi.fn()} />
        <SaveBar open message="Вторая" onSave={vi.fn()} />
      </>,
    )
    expect(screen.getAllByRole('status')).toHaveLength(2)
  })
})

it('installs beforeunload only while explicitly enabled and open', () => {
  const dispatch = () => window.dispatchEvent(new Event('beforeunload', { cancelable: true }))
  const save = vi.fn()
  const { rerender, unmount } = render(<SaveBar open onSave={save} />)
  expect(dispatch()).toBe(true)
  rerender(<SaveBar open beforeUnload onSave={save} />)
  expect(dispatch()).toBe(false)
  rerender(<SaveBar open={false} beforeUnload onSave={save} />)
  expect(dispatch()).toBe(true)
  rerender(<SaveBar open beforeUnload onSave={save} />)
  unmount()
  expect(dispatch()).toBe(true)
})

describe('typed confirmation and optional reason', () => {
  it('requires an exact trimmed value for Save and Mod+S and shows a decorative check', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    const onChange = vi.fn()
    render(<SaveBar open hotkey onSave={onSave} confirm={{ expected: '  node-a  ', id: 'target-name', onChange }} />)
    const input = screen.getByRole('textbox', { name: 'Введите node-a для подтверждения' })
    const save = screen.getByRole('button', { name: 'Сохранить' })
    expect(input).toHaveAttribute('id', 'target-name')
    expect(input).toHaveAttribute('autocomplete', 'off')
    expect(input).toHaveAttribute('spellcheck', 'false')
    expect(input).toHaveAttribute('data-1p-ignore', '')
    expect(save).toBeDisabled()
    await user.type(input, 'NODE-A')
    expect(save).toBeDisabled()
    fireEvent.keyDown(input, { key: 's', ctrlKey: true })
    expect(onSave).not.toHaveBeenCalled()

    await user.clear(input)
    await user.type(input, ' node-a ')
    expect(onChange).toHaveBeenLastCalledWith(' node-a ')
    expect(save).toBeEnabled()
    expect(input).toHaveClass('border-ok')
    expect(screen.getByRole('complementary').querySelector('[data-slot="save-bar-confirm-match"]'))
      .toHaveAttribute('aria-hidden', 'true')
    fireEvent.keyDown(input, { key: 's', ctrlKey: true })
    expect(onSave).toHaveBeenCalledOnce()
  })

  it.each([
    { targetLabel: undefined, placeholder: undefined, language: 'ru', label: 'Скопировать текст подтверждения', copied: 'Скопировано' },
    { targetLabel: 'Archive', placeholder: 'Type the code', language: 'en', label: 'Copy confirmation text', copied: 'Copied' },
    { targetLabel: 'Arxiv', placeholder: undefined, language: 'uz', label: 'Tasdiqlash matnini nusxalash', copied: 'Nusxalandi' },
  ])('shows the hint and copies the confirmation text in $language without filling the input', async ({
    targetLabel, placeholder, language, label, copied,
  }) => {
    const user = userEvent.setup()
    const { Provider } = createI18n({}, { storageKey: `save-bar-copy-${language}`, languages: [language] })
    const expected = '  archive-17  '
    const onSave = vi.fn()
    const onChange = vi.fn()
    const { container } = render(<Provider><SaveBar open onSave={onSave} targetLabel={targetLabel} saveLabel="Commit"
      confirm={{ expected, placeholder, onChange }} /></Provider>)
    const input = screen.getByRole('textbox')
    const copy = screen.getByRole('button', { name: label })
    const placement = targetLabel ? '[data-slot="save-bar-target"]' : '[data-slot="save-bar-confirm"]'
    expect(container.ownerDocument.querySelector(placement)).toContainElement(copy)
    expect(input).toHaveAttribute('placeholder', placeholder ?? expected)
    expect(input).toHaveValue('')
    await user.tab()
    expect(copy).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(await navigator.clipboard.readText()).toBe('archive-17')
    expect(screen.getByRole('button', { name: copied })).toBe(copy)
    await user.tab()
    expect(input).toHaveFocus()
    expect(input).toHaveValue('')
    expect(onChange).not.toHaveBeenCalled()
    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Commit' })).toBeDisabled()
  })

  it('clears only the local value on discard and closing', async () => {
    const user = userEvent.setup()
    const onDiscard = vi.fn()
    const onSave = vi.fn()
    const confirm = { expected: 'node-a' }
    const { rerender } = render(<SaveBar open onSave={onSave} onDiscard={onDiscard} confirm={confirm} />)
    const input = () => screen.getByRole('textbox')
    await user.type(input(), 'node-a')
    await user.click(screen.getByRole('button', { name: 'Сбросить' }))
    expect(onDiscard).toHaveBeenCalledOnce()
    expect(input()).toHaveValue('')
    await user.type(input(), 'node-a')
    rerender(<SaveBar open={false} onSave={onSave} onDiscard={onDiscard} confirm={confirm} />)
    await waitFor(() => expect(screen.queryByRole('textbox')).not.toBeInTheDocument())
    rerender(<SaveBar open onSave={onSave} onDiscard={onDiscard} confirm={confirm} />)
    expect(input()).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Сохранить' })).toBeDisabled()

    const onChange = vi.fn()
    rerender(<SaveBar open tone="danger" onSave={onSave} onDiscard={onDiscard} confirm={{
      ...confirm, value: 'node-a', onChange, label: <span>Resource name</span>,
    }} />)
    expect(screen.getByRole('textbox', { name: 'Resource name' })).toHaveValue('node-a')
    await user.click(screen.getByRole('button', { name: 'Сбросить' }))
    expect(input()).toHaveValue('node-a')
    expect(onChange).not.toHaveBeenCalled()
    await user.type(input(), '{Enter}')
    expect(onSave).not.toHaveBeenCalled()
  })

  it('reveals an optional reason from the keyboard, focuses it and preserves a supplied value on collapse', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    const reason = { value: '', onChange: vi.fn(), collapsible: true }
    const confirm = { expected: 'node-a' }
    const { rerender } = render(<SaveBar open onSave={onSave} confirm={confirm} reason={reason} />)
    const label = 'Причина изменения'
    expect(screen.queryByRole('textbox', { name: label })).not.toBeInTheDocument()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Скопировать текст подтверждения' })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: '+ Причина' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('textbox', { name: label })).toHaveFocus()
    expect(screen.getByRole('button', { name: '− Скрыть причину' })).toHaveAttribute('aria-expanded', 'true')
    rerender(<SaveBar open onSave={onSave} confirm={confirm} reason={{ ...reason, value: 'Maintenance' }} />)
    await user.tab({ shift: true })
    await user.tab({ shift: true })
    await user.keyboard(' ')
    expect(screen.getByRole('button', { name: '+ Причина' })).toHaveFocus()
    expect(screen.queryByRole('textbox', { name: label })).not.toBeInTheDocument()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('textbox', { name: label })).toHaveValue('Maintenance')
  })

  it.each(['{Backspace}{Backspace}{Backspace}{Backspace}{Backspace}', '{Control>}a{/Control}{Backspace}'])(
    'keeps a prefilled reason open when its text is cleared with %s',
    async keys => {
      const user = userEvent.setup()
      function Editor() {
        const [value, setValue] = useState('Saved')
        return <SaveBar open onSave={vi.fn()} reason={{ value, onChange: setValue, collapsible: true }} />
      }
      render(<Editor />)
      const input = screen.getByRole('textbox', { name: 'Причина изменения' })
      await user.click(input)
      await user.keyboard('{End}' + keys)
      expect(input).toHaveFocus()
      expect(input).toHaveValue('')
      await user.keyboard('new')
      expect(input).toHaveFocus()
      expect(input).toHaveValue('new')
      await user.click(screen.getByRole('button', { name: '− Скрыть причину' }))
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    },
  )

  it('keeps required and legacy reasons visible and supports a toggle without confirmation', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    const reason = { value: '', onChange: vi.fn() }
    const { rerender } = render(<SaveBar open onSave={onSave} reason={reason} />)
    expect(screen.getByRole('textbox')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Сохранить' })).toBeEnabled()
    expect(screen.queryByRole('button', { name: '+ Причина' })).not.toBeInTheDocument()

    rerender(<SaveBar open onSave={onSave} reason={{ ...reason, collapsible: true, required: true }} />)
    expect(screen.getByRole('textbox')).toBeRequired()
    expect(screen.getByRole('button', { name: 'Сохранить' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: '+ Причина' })).not.toBeInTheDocument()
    rerender(<SaveBar open onSave={onSave} reason={{ ...reason, collapsible: true }} />)
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '+ Причина' }))
    expect(screen.getByRole('textbox')).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Сохранить' })).toBeEnabled()
  })
})

it('places the explicit drawer bar in its drawer portal and displays the captured target and summary', async () => {
  render(<Drawer title="Edit target" open onClose={() => {}}>
    <input aria-label="Last field" />
    <SaveBar open onSave={() => {}} placement="drawer" summary={<strong>2 changes</strong>} targetLabel="Production West" />
  </Drawer>)
  const dialog = screen.getByRole('dialog', { name: 'Edit target' })
  const bar = await within(dialog).findByRole('complementary')
  expect(bar.parentElement).toHaveAttribute('data-slot', 'modal-save-bar')
  expect(bar).toHaveAttribute('data-placement', 'drawer')
  expect(bar).toHaveClass('absolute')
  expect(bar).not.toHaveClass('fixed')
  expect(within(bar).getByText('2 changes')).toBeVisible()
  expect(within(bar).getByText('Production West')).toBeVisible()
})

it('remeasures an expanded diff after the HeroUI modal footer and header change', async () => {
  const offset = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
    if (this.dataset.slot === 'modal-footer') return 64
    if (this.dataset.slot === 'modal-header') return 32
    return 0
  })
  const fixture = (header: boolean, footer: boolean) => (
    <HeroModal.Backdrop isOpen>
      <HeroModal.Container>
        <HeroModal.Dialog aria-label="Редактор">
          {header && <HeroModal.Header>Настройки</HeroModal.Header>}
          <HeroModal.Body><SaveBar open onSave={vi.fn()} diff={<p>Подробности</p>} /></HeroModal.Body>
          {footer && <HeroModal.Footer>Нижняя панель</HeroModal.Footer>}
        </HeroModal.Dialog>
      </HeroModal.Container>
    </HeroModal.Backdrop>
  )
  const { rerender } = render(fixture(true, false))
  await userEvent.click(screen.getByRole('button', { name: 'Что изменится' }))
  const bar = screen.getByRole('complementary')
  const height = () => bar.style.getPropertyValue('--ui-save-bar-fixed-height')
  await waitFor(() => expect(height()).toBe('32px'))
  rerender(fixture(true, true))
  await waitFor(() => expect(height()).toBe('96px'))
  rerender(fixture(false, true))
  await waitFor(() => expect(height()).toBe('64px'))
  rerender(fixture(false, false))
  await waitFor(() => expect(height()).toBe('0px'))
  offset.mockRestore()
})
