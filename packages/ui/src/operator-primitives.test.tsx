import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { createI18n } from '@sintezza/platform-ui-core/i18n'
import {
  AboutDialog, ActionPreview, ConfirmDialog, DangerConfirm, DateTimeInput, Dialog, Drawer,
  ExpandableError, OperationProgressBanner, SecretRevealDialog, SelectionChipGroup,
} from './index'

const { Provider: English } = createI18n({}, { storageKey: 'operator-test-language', defaultLanguage: 'en' })
const audit = async (target: HTMLElement) => {
  expect((await axe(target, { rules: { 'color-contrast': { enabled: false } } })).violations).toEqual([])
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('DateTimeInput', () => {
  it('reports draft validity transitions while preserving the committed value', async () => {
    const user = userEvent.setup()
    const changed = vi.fn()
    const validity = vi.fn()
    function Fixture() {
      const [value, setValue] = useState('')
      return <DateTimeInput label="Срок" value={value}
        min="2032-02-28T09:00"
        onChange={next => { changed(next); setValue(next) }}
        onDraftValidityChange={valid => validity(valid)}
      />
    }
    render(<Fixture />)
    const field = screen.getByRole('textbox', { name: 'Срок' })
    const type = (value: string) => fireEvent.change(field, { target: { value } })

    expect(validity).not.toHaveBeenCalled()
    type('29.02.')
    type('31.02.2032 10:00')
    type('28.02.2032 08:00')
    expect(validity.mock.calls).toEqual([[false]])
    expect(changed).not.toHaveBeenCalled()
    type('29.02.2032 10:00')
    expect(changed).toHaveBeenLastCalledWith('2032-02-29T10:00')
    type('29.02.')
    type('')
    expect(changed).toHaveBeenLastCalledWith('')
    type('broken')
    await user.click(screen.getByRole('button', { name: 'Открыть календарь' }))
    await user.click(screen.getByRole('button', { name: 'Очистить' }))
    expect(changed).toHaveBeenLastCalledWith('')
    expect(validity.mock.calls).toEqual([[false], [true], [false], [true], [false], [true]])
  })

  it('navigates days and months, applies a time and restores focus inside a dialog', async () => {
    const user = userEvent.setup()
    const changed = vi.fn()
    const close = vi.fn()
    render(
      <Dialog open onClose={close} title="Параметры">
        <DateTimeInput label="Срок" value="2032-02-28T14:06" onChange={changed}
          min="2032-02-22T09:00" max="2032-03-31T23:59" />
      </Dialog>,
    )
    const dialog = screen.getByRole('dialog', { name: 'Параметры' })
    const trigger = within(dialog).getByRole('button', { name: 'Открыть календарь' })
    await user.click(trigger)
    const calendar = within(dialog).getByRole('dialog', { name: 'Выбрать дату и время' })
    const day = (label: RegExp) => within(calendar).getByRole('button', { name: label })
    expect(day(/21 февраля/)).toBeDisabled()
    expect(day(/28 февраля/)).toHaveFocus()
    await user.keyboard('{ArrowRight}{ArrowDown}')
    expect(day(/, 7 марта/)).toHaveFocus()
    await user.keyboard('{ArrowLeft}{ArrowUp}')
    expect(day(/28 февраля/)).toHaveFocus()
    await user.keyboard('{PageDown}')
    expect(day(/28 марта/)).toHaveFocus()
    await user.keyboard('{PageUp}{ArrowRight}{Enter}')
    expect(day(/29 февраля/).parentElement).toHaveAttribute('aria-selected', 'true')
    await audit(calendar)
    const hour = within(calendar).getByRole('textbox', { name: 'Часы' })
    await user.clear(hour)
    await user.type(hour, '25')
    expect(day(/Применить/)).toBeDisabled()
    await user.clear(hour)
    await user.type(hour, '9{Enter}')
    expect(changed).toHaveBeenCalledExactlyOnceWith('2032-02-29T09:06')
    await waitFor(() => expect(trigger).toHaveFocus())
    await user.keyboard('{Enter}{Escape}')
    await waitFor(() => expect(trigger).toHaveFocus())
    expect(close).not.toHaveBeenCalled()
  })

  it('uses the same bounds in the field and the calendar', async () => {
    const user = userEvent.setup()
    const changed = vi.fn()
    render(<DateTimeInput label="Срок" value="2032-02-28T10:00" onChange={changed}
      min="2032-02-28T09:00" max="2032-02-28T20:00" />)

    const field = screen.getByRole('textbox', { name: 'Срок' })
    fireEvent.change(field, { target: { value: '28.02.2032 21:00' } })
    fireEvent.blur(field)
    const message = 'Укажите дату и время от 28.02.2032 09:00 до 28.02.2032 20:00.'
    expect(screen.getByRole('alert')).toHaveTextContent(message)

    await user.click(screen.getByRole('button', { name: 'Открыть календарь' }))
    const calendar = within(screen.getByRole('dialog', { name: 'Выбрать дату и время' }))
    const hours = calendar.getByRole('textbox', { name: 'Часы' })
    await user.clear(hours)
    await user.type(hours, '08')
    expect(calendar.getByRole('alert')).toHaveTextContent(message)
    expect(calendar.getByRole('button', { name: 'Применить' })).toBeDisabled()
    expect(changed).not.toHaveBeenCalled()
  })

  it('validates manual entries, keeps the ISO contract and inherits language in a drawer', async () => {
    const user = userEvent.setup()
    const changed = vi.fn()
    function Fixture() {
      const [value, setValue] = useState('2032-02-28T14:06')
      return <English><Drawer open onClose={() => {}} title="Deadline settings">
        <p id="deadline-hint">Use the local wall clock.</p>
        <DateTimeInput label="Deadline" value={value}
          onChange={next => { changed(next); setValue(next) }} timeZoneLabel="Moscow time"
          min="2032-02-28T09:00" max="2032-03-31T23:59" required describedBy="deadline-hint" placeholder="Custom format" />
      </Drawer></English>
    }
    render(<Fixture />)
    const field = screen.getByRole('textbox', { name: 'Deadline' })
    expect(field).toBeRequired()
    expect(field).toHaveAttribute('placeholder', 'Custom format')
    expect(field).toHaveAccessibleDescription('Use the local wall clock. Moscow time')
    await user.clear(field)
    changed.mockClear()
    await user.type(field, '2032-02-28 08:00')
    await user.tab()
    expect(changed).not.toHaveBeenCalled()
    expect(field).toBeInvalid()
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a date and time from 2032-02-28 09:00 to 2032-03-31 23:59.')
    fireEvent.focus(window)
    expect(field).toHaveValue('2032-02-28 08:00')
    await user.clear(field)
    await user.type(field, '29.02.2032 12:31')
    expect(changed).toHaveBeenLastCalledWith('2032-02-29T12:31')
    expect(field).toHaveValue('2032-02-29 12:31')
    const drawer = screen.getByRole('dialog', { name: 'Deadline settings' })
    await user.click(within(drawer).getByRole('button', { name: 'Open calendar' }))
    const calendar = within(drawer).getByRole('dialog', { name: 'Choose date and time' })
    expect(within(calendar).getByRole('button', { name: /Sunday, 29 February 2032/ })).toHaveFocus()
    expect(within(calendar).queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument()
  })
})

describe('ConfirmDialog and DangerConfirm', () => {
  it('uses safe initial focus, explains the action, blocks pending dismissals and restores focus', async () => {
    const user = userEvent.setup()
    const confirmed = vi.fn()
    function Fixture() {
      const [open, setOpen] = useState(false)
      const [checked, setChecked] = useState(false)
      const [pending, setPending] = useState(false)
      return <>
        <button onClick={() => setOpen(true)}>Настроить</button>
        <ConfirmDialog open={open} onClose={() => setOpen(false)}
          onConfirm={() => { confirmed(); setPending(true) }} title="Удалить правило?"
          description="Правило перестанет действовать." confirmLabel="Удалить" tone="danger"
          pending={pending} confirmDisabled={!checked} preview={<ActionPreview detail="Правило будет удалено." impact="Проверки остановятся." />}>
          <DangerConfirm title="Риск" label="Я подтверждаю" checked={checked} onCheckedChange={setChecked} description="Требуется подтверждение." />
        </ConfirmDialog>
      </>
    }
    render(<Fixture />)
    const trigger = screen.getByRole('button', { name: 'Настроить' })
    await user.click(trigger)
    const dialog = screen.getByRole('alertdialog', { name: 'Удалить правило?' })
    const cancel = within(dialog).getByRole('button', { name: 'Отменить' })
    expect(cancel).toHaveFocus()
    expect(dialog).toHaveAccessibleDescription('Правило перестанет действовать.')
    expect(within(dialog).getByRole('region', { name: 'Что произойдет' })).toHaveTextContent('Последствия')
    await audit(dialog)
    await user.keyboard('{Escape}')
    await waitFor(() => expect(trigger).toHaveFocus())
    await user.keyboard('{Enter}')
    const checkbox = screen.getByRole('checkbox', { name: 'Я подтверждаю' })
    const confirm = screen.getByRole('button', { name: 'Удалить' })
    expect(confirm).toBeDisabled()
    checkbox.focus()
    await user.keyboard(' ')
    await user.click(confirm)
    expect(confirmed).toHaveBeenCalledOnce()
    expect(confirm).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Отменить' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Закрыть' })).toBeDisabled()
    await user.keyboard('{Escape}')
    expect(screen.getByRole('status')).toHaveTextContent('Выполняется')
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
  })

  it('allows an explicit dialog role for danger tone', () => {
    render(<ConfirmDialog open onClose={vi.fn()} onConfirm={vi.fn()}
      title="Confirm" confirmLabel="Apply" tone="danger" role="dialog" />)
    expect(screen.getByRole('dialog', { name: 'Confirm' })).toBeVisible()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('associates the disabled reason with the checkbox', async () => {
    const { container } = render(<DangerConfirm title="Подтверждение" label="Продолжить" checked={false}
      onCheckedChange={vi.fn()} disabled disabledReason="Требуется разрешение" />)
    const checkbox = screen.getByRole('checkbox', { name: 'Продолжить' })
    expect(checkbox).toBeDisabled()
    expect(checkbox).toHaveAccessibleDescription('Требуется разрешение')
    await audit(container)
  })
})

describe('SelectionChipGroup', () => {
  const options = [
    { value: 'one', label: 'Первый', count: 2 },
    { value: 'two', label: 'Второй', accessibleLabel: 'Вторая запись', disabled: true },
    { value: 'three', label: 'Третий' },
  ] as const

  it('uses radio semantics and selects with arrows while skipping disabled items', async () => {
    const user = userEvent.setup()
    function Fixture() {
      const [value, setValue] = useState<string>('one')
      return <SelectionChipGroup mode="single" accessibleLabel="Фильтр" options={options} value={value} onChange={setValue} />
    }
    const { container } = render(<Fixture />)
    const first = screen.getByRole('radio', { name: 'Первый 2' })
    const third = screen.getByRole('radio', { name: 'Третий' })
    await user.tab()
    expect(first).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(third).toHaveFocus()
    expect(third).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Вторая запись' })).toBeDisabled()
    await audit(container)
  })

  it('exposes mixed state and preserves disabled selections on select-all and clear-all', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    function Fixture() {
      const [value, setValue] = useState<ReadonlySet<string>>(new Set(['one', 'two']))
      return <SelectionChipGroup mode="multiple" all accessibleLabel="Фильтры" value={value} options={options}
        onChange={next => { change(next); setValue(next) }} />
    }
    render(<Fixture />)
    const all = screen.getByRole('checkbox', { name: 'Все' })
    expect(all).toBePartiallyChecked()
    await user.tab()
    expect(screen.getByRole('checkbox', { name: 'Первый 2' })).toHaveFocus()
    await user.keyboard('{ArrowLeft}')
    expect(all).toHaveFocus()
    expect(all).toHaveAttribute('tabindex', '0')
    await user.keyboard(' ')
    expect(all).toBeChecked()
    expect(change).toHaveBeenLastCalledWith(new Set(['one', 'two', 'three']))
    await user.keyboard(' ')
    expect(all).not.toBeChecked()
    expect(change).toHaveBeenLastCalledWith(new Set(['two']))
  })

  it('opens the compact popover, focuses its current chip and closes with Escape', async () => {
    vi.stubGlobal('matchMedia', (media: string) => ({
      matches: media === '(width < 640px)', media, addEventListener: vi.fn(), removeEventListener: vi.fn(),
    }))
    const user = userEvent.setup()
    render(<SelectionChipGroup mode="single" accessibleLabel="Фильтр"
      options={options} value="three" onChange={vi.fn()} />)
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument()
    await user.tab()
    const trigger = screen.getByRole('button', { name: /Фильтр/ })
    expect(trigger).toHaveFocus()
    await user.keyboard('{Enter}')
    const panel = screen.getByRole('dialog', { name: 'Фильтр' })
    expect(within(panel).getByRole('radio', { name: 'Третий' })).toHaveFocus()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(trigger).toHaveFocus())
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument()
  })
})

describe('SecretRevealDialog', () => {
  it('blocks exposure during verification and after errors, and retries on request', async () => {
    const user = userEvent.setup()
    const onRetryVerify = vi.fn()
    const props = { open: true, onClose: vi.fn(), title: 'Result', value: 'sample-placeholder', warning: 'Save the value.' }
    const { rerender } = render(<SecretRevealDialog {...props} verifying />)
    expect(screen.getByText('Проверяем доступ…')).toBeVisible()
    expect(screen.queryByText(props.value)).not.toBeInTheDocument()

    rerender(<SecretRevealDialog {...props} verificationError="Unverified" onRetryVerify={onRetryVerify} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Unverified')
    expect(screen.getByRole('button', { name: 'Скопировать значение' })).toBeDisabled()
    expect(screen.queryByText(props.value)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Повторить' }))
    expect(onRetryVerify).toHaveBeenCalledOnce()

    rerender(<SecretRevealDialog {...props} verificationError={false} />)
    expect(screen.getByText(props.value)).toBeVisible()
  })

  it.each([false, true])('blocks a boolean verification error and recovers with masking=%s', async maskedByDefault => {
    const user = userEvent.setup()
    const props = {
      open: true, onClose: vi.fn(), title: 'Result', value: 'sample-placeholder',
      warning: 'Save the value.', maskedByDefault, onRetryVerify: vi.fn(),
    }
    const { rerender } = render(<SecretRevealDialog {...props} verifying />)
    const copy = () => screen.getByRole('button', { name: 'Скопировать значение' })
    const reveal = () => screen.getByRole('button', { name: 'Показать значение' })
    expect(copy()).toBeDisabled()
    expect(screen.queryByText(props.value)).not.toBeInTheDocument()

    rerender(<SecretRevealDialog {...props} verificationError />)
    expect(screen.getByRole('alert')).toHaveTextContent('Не удалось подтвердить доступ.')
    expect(copy()).toBeDisabled()
    if (maskedByDefault) expect(reveal()).toBeDisabled()
    expect(screen.queryByText(props.value)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Повторить' }))
    expect(props.onRetryVerify).toHaveBeenCalledOnce()

    rerender(<SecretRevealDialog {...props} verificationError={false} />)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(copy()).toBeEnabled()
    if (maskedByDefault) {
      expect(screen.queryByText(props.value)).not.toBeInTheDocument()
      await user.click(reveal())
    }
    expect(screen.getByText(props.value)).toBeVisible()
  })

  it('never leaves example data in DOM or storage when closed or null, resets masking and copies on demand', async () => {
    const user = userEvent.setup()
    const sample = 'example-value-only'
    const replacement = 'another-example-value'
    function Fixture() {
      const [open, setOpen] = useState(false)
      const [value, setValue] = useState<string | null>(sample)
      return <>
        <button onClick={() => setOpen(true)}>Открыть пример</button>
        <SecretRevealDialog open={open} onClose={() => setOpen(false)} title="Значение"
          value={value} maskedByDefault warning="Сохраните значение." meta={<>
            <button onClick={() => setValue(replacement)}>Заменить</button>
            <button onClick={() => setValue(null)}>Сбросить</button>
          </>} />
      </>
    }
    const storage = vi.spyOn(Storage.prototype, 'setItem')
    try {
      render(<Fixture />)
      const trigger = screen.getByRole('button', { name: 'Открыть пример' })
      await user.click(trigger)
      const dialog = screen.getByRole('dialog', { name: 'Значение' })
      const content = within(dialog)
      expect(document.body.innerHTML).not.toContain(sample)
      await audit(dialog)
      await user.click(content.getByRole('button', { name: 'Скопировать значение' }))
      expect(await navigator.clipboard.readText()).toBe(sample)
      const reveal = content.getByRole('button', { name: 'Показать значение' })
      reveal.focus()
      await user.keyboard('{Enter}')
      expect(content.getByText(sample)).toBeInTheDocument()
      await user.click(content.getByRole('button', { name: 'Заменить' }))
      expect(document.body.innerHTML).not.toContain(sample)
      expect(document.body.innerHTML).not.toContain(replacement)
      await user.click(content.getByRole('button', { name: 'Показать значение' }))
      expect(content.getByText(replacement)).toBeInTheDocument()
      await user.keyboard('{Escape}')
      expect(document.body.innerHTML).not.toContain(sample)
      expect(document.body.innerHTML).not.toContain(replacement)
      await waitFor(() => expect(trigger).toHaveFocus())
      await user.keyboard('{Enter}')
      expect(document.body.innerHTML).not.toContain(replacement)
      const reopened = within(screen.getByRole('dialog', { name: 'Значение' }))
      await user.click(reopened.getByRole('button', { name: 'Сбросить' }))
      expect(reopened.queryByText('Сохраните значение.')).not.toBeInTheDocument()
      expect(reopened.queryByRole('button', { name: 'Скопировать значение' })).not.toBeInTheDocument()
      expect(storage).not.toHaveBeenCalled()
    } finally {
      storage.mockRestore()
    }
  })
})

describe('OperationProgressBanner', () => {
  it('ticks only while running, outside of the status announcements', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2032-02-28T14:00:03Z'))
    const props = { label: 'Проверка', startedAt: '2032-02-28T14:00:00Z' }
    const { rerender } = render(<OperationProgressBanner {...props} status="running" />)
    expect(screen.getByRole('status')).toHaveTextContent('Выполняется')
    expect(screen.getByRole('status')).not.toHaveTextContent('00:03')
    expect(screen.getByRole('timer')).toHaveTextContent('00:03')
    act(() => vi.advanceTimersByTime(2_000))
    expect(screen.getByRole('timer')).toHaveTextContent('00:05')
    rerender(<OperationProgressBanner {...props} status="success" statusText="Проверено" />)
    expect(screen.queryByRole('timer')).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Проверено')
    expect(vi.getTimerCount()).toBe(0)
  })

  it('exposes optional actions to the keyboard', async () => {
    const user = userEvent.setup()
    const details = vi.fn()
    const close = vi.fn()
    const { container } = render(<OperationProgressBanner status="warning" label="Проверка" details="Доступ ограничен"
      onOpenDetails={details} onClose={close} compact />)
    await audit(container)
    await user.tab()
    await user.keyboard('{Enter}')
    expect(details).toHaveBeenCalledOnce()
    await user.tab()
    await user.keyboard('{Enter}')
    expect(close).toHaveBeenCalledOnce()
  })
})

describe('AboutDialog', () => {
  it('groups entries by date, renders a secure commit link and restores focus', async () => {
    const user = userEvent.setup()
    function Fixture() {
      const [open, setOpen] = useState(false)
      return <>
        <button onClick={() => setOpen(true)}>Открыть сведения</button>
        <AboutDialog open={open} onClose={() => setOpen(false)} appName="Консоль" version="0.7.0"
          buildSha="abcdef123456" commitUrlPrefix="https://example.com/commit/" entries={[
            { date: '2032-02-27', id: '1', text: 'Ранняя запись' },
            { date: '2032-02-28', id: '2', text: 'Новая запись' },
            { date: '2032-02-28', id: '3', text: 'Еще одна запись' },
          ]} />
      </>
    }
    render(<Fixture />)
    await user.tab()
    const trigger = screen.getByRole('button', { name: 'Открыть сведения' })
    await user.keyboard('{Enter}')
    const dialog = screen.getByRole('dialog', { name: 'О системе' })
    const groups = within(dialog).getAllByRole('list')
    expect(groups.map(group => within(group).getAllByRole('listitem').length)).toEqual([2, 1])
    expect(groups[0]).toHaveTextContent('Новая запись')
    const link = within(dialog).getByRole('link', { name: 'Открыть коммит сборки abcdef12' })
    expect(link).toHaveAttribute('href', 'https://example.com/commit/abcdef123456')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    await audit(dialog)
    await user.keyboard('{Escape}')
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it('shows loading, failure and empty states and rejects unsafe link prefixes', () => {
    const defaults = { open: true, onClose: vi.fn(), appName: 'Консоль', entries: [], buildSha: 'abcdef123456',
      commitUrlPrefix: 'javascript:alert(1)//' }
    const { rerender } = render(<AboutDialog {...defaults} loading />)
    expect(screen.getByRole('status')).toHaveTextContent('Загрузка')
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    rerender(<AboutDialog {...defaults} error="Данные недоступны" />)
    expect(screen.getByRole('alert')).toHaveTextContent('Данные недоступны')
    rerender(<AboutDialog {...defaults} emptyMessage="Новых записей нет" />)
    expect(screen.getByText('Новых записей нет')).toBeInTheDocument()
  })
})

it('places interactive dialog header actions after the title and before the close button', async () => {
  const user = userEvent.setup()
  const action = vi.fn()
  const close = vi.fn()
  render(
    <Dialog open onClose={close} title="Длинный заголовок диалога" headerActions={<button onClick={action}>Обновить</button>}>
      Содержимое
    </Dialog>,
  )
  const dialog = within(screen.getByRole('dialog', { name: 'Длинный заголовок диалога' }))
  expect(dialog.getByRole('heading')).toHaveClass('min-w-0')
  expect(dialog.getAllByRole('button')).toEqual([dialog.getByRole('button', { name: 'Обновить' }), dialog.getByRole('button', { name: 'Закрыть' })])
  await user.click(dialog.getByRole('button', { name: 'Обновить' }))
  expect(action).toHaveBeenCalledOnce()
  expect(close).not.toHaveBeenCalled()
  await user.click(dialog.getByRole('button', { name: 'Закрыть' }))
  expect(close).toHaveBeenCalledOnce()
})

it('renders short single-line errors as plain text at the threshold', () => {
  render(<ExpandableError text="Too long" collapseThreshold={8} />)
  expect(screen.getByText('Too long')).toBeVisible()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

it.each([
  ['Long failure '.repeat(8), undefined],
  ['Failed\nTry again', undefined],
  ['Failed', 0],
])('expands, offers copying, and collapses %j', (text, collapseThreshold) => {
  render(<ExpandableError text={text} collapseThreshold={collapseThreshold} />)
  fireEvent.click(screen.getByTitle('Показать полный текст ошибки'))
  expect(screen.getByRole('button', { name: 'Скопировать текст ошибки' })).toBeVisible()
  fireEvent.click(screen.getByTitle('Свернуть текст ошибки'))
  expect(screen.getByTitle('Показать полный текст ошибки')).toBeVisible()
})
