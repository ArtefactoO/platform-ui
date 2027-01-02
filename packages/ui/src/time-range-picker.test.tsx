import { Dialog } from './dialog'
import { Drawer } from './drawer'
import { useState } from 'react'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TimeRangePicker, resolveTimeRange, type TimeRangePickerProps, type TimeRangeValue } from './index'
import { createI18n } from './i18n'

const now = new Date(2026, 11, 11, 18, 0, 45)
const hours = (count: number) => count * 3_600_000
const initial: TimeRangeValue = { kind: 'preset', preset: '24h' }
const storageKey = 'test.time-ranges'
const { Provider } = createI18n({}, { storageKey: 'test.time-range-language', defaultLanguage: 'en' })

function Fixture({ value = initial, onChange, ...props }: Partial<TimeRangePickerProps>) {
  const [current, setCurrent] = useState(value)
  return <TimeRangePicker {...props} value={current} onChange={(next) => {
    setCurrent(next)
    onChange?.(next)
  }} />
}

function openPicker(label = 'Последние 24 часа') {
  fireEvent.click(screen.getByRole('button', { name: label }))
  return screen.getByRole('dialog', { name: 'Период' })
}

function enterRange(from: string, to: string) {
  fireEvent.change(screen.getByLabelText('Начало'), { target: { value: from } })
  fireEvent.change(screen.getByLabelText('Конец'), { target: { value: to } })
}

function absolute(from: Date, to: Date): TimeRangeValue {
  return { kind: 'absolute', from: from.toISOString(), to: to.toISOString() }
}

beforeEach(() => {
  vi.setSystemTime(now)
  localStorage.removeItem(storageKey)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('resolveTimeRange', () => {
  it('resolves rolling and calendar presets from the supplied local time', () => {
    expect(resolveTimeRange(initial, now)).toEqual({ from: new Date(+now - hours(24)), to: now })
    expect(resolveTimeRange({ kind: 'preset', preset: 'today' }, now))
      .toEqual({ from: new Date(2026, 11, 11), to: now })
    expect(resolveTimeRange({ kind: 'preset', preset: 'yesterday' }, now))
      .toEqual({ from: new Date(2026, 11, 10), to: new Date(2026, 11, 11) })
    expect(resolveTimeRange({ kind: 'preset', preset: 'thisWeek' }, now))
      .toEqual({ from: new Date(2026, 11, 7), to: now })
  })

  it('accepts ISO and Date limits without sharing date objects', () => {
    const start = new Date(+now - hours(3))
    const result = resolveTimeRange({ kind: 'absolute', from: start, to: now.toISOString() })
    expect(result).toEqual({ from: start, to: now })
    expect(result.from).not.toBe(start)
  })
})

describe('TimeRangePicker', () => {
  it('shows the active preset and applies a quick range immediately', () => {
    const onChange = vi.fn()
    render(<Fixture onChange={onChange} />)
    const panel = openPicker()
    expect(within(panel).getByRole('button', { name: 'Последние 24 часа' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(within(panel).getByRole('button', { name: 'Последний час' }))
    expect(onChange).toHaveBeenCalledWith({ kind: 'preset', preset: '1h' })
    expect(panel).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Последний час' })).toBeVisible()
  })

  it('localizes a custom preset and emits a self-contained value', () => {
    const onChange = vi.fn()
    render(<Provider><Fixture showStepButtons={false} onChange={onChange} presets={[
      { id: '90m', durationMs: hours(1.5), label: { ru: 'Полтора часа', en: 'Last 90 minutes' } },
    ]} /></Provider>)
    expect(screen.queryByRole('button', { name: 'Previous range' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Last 24 hours' }))
    expect(screen.getByLabelText('Start')).toHaveValue('2026-12-10 18:00')
    fireEvent.click(screen.getByRole('button', { name: 'Last 90 minutes' }))
    const next = onChange.mock.calls[0][0]
    expect(next).toEqual({ kind: 'preset', preset: '90m', durationMs: hours(1.5) })
    expect(resolveTimeRange(JSON.parse(JSON.stringify(next)), now)).toEqual({ from: new Date(+now - hours(1.5)), to: now })
  })

  it('shifts by one span, then blocks the next shift at now', () => {
    const onChange = vi.fn()
    render(<Fixture onChange={onChange} />)
    const next = screen.getByRole('button', { name: 'Следующий период' })
    expect(next).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Предыдущий период' }))
    expect(onChange).toHaveBeenLastCalledWith(absolute(new Date(+now - hours(48)), new Date(+now - hours(24))))
    expect(next).toBeEnabled()
    fireEvent.click(next)
    expect(onChange).toHaveBeenLastCalledWith(absolute(new Date(+now - hours(24)), now))
    expect(next).toBeDisabled()
    expect(screen.getByRole('button', { name: '10 дек., 18:00 – 11 дек., 18:00' })).toBeVisible()
  })

  it('reenables forward navigation as time moves beyond a clamped absolute range', async () => {
    vi.useFakeTimers()
    render(<Fixture value={absolute(new Date(+now - hours(1)), now)} />)
    const next = screen.getByRole('button', { name: 'Следующий период' })
    expect(next).toBeDisabled()
    await act(() => vi.advanceTimersByTimeAsync(60_000))
    expect(next).toBeEnabled()
  })

  it('clamps a partial forward step and preserves the span', () => {
    const onChange = vi.fn()
    render(<Fixture onChange={onChange} value={absolute(new Date(+now - hours(3)), new Date(+now - hours(1)))} />)
    fireEvent.click(screen.getByRole('button', { name: 'Следующий период' }))
    expect(onChange).toHaveBeenCalledWith(absolute(new Date(+now - hours(2)), now))
  })

  it('allows a full forward step into the future when enabled', () => {
    const onChange = vi.fn()
    render(<Fixture onChange={onChange} allowFuture />)
    fireEvent.click(screen.getByRole('button', { name: 'Следующий период' }))
    expect(onChange).toHaveBeenCalledWith(absolute(now, new Date(+now + hours(24))))
  })

  it('validates dates, order, future and maximum span before applying the manual range', () => {
    const onChange = vi.fn()
    render(<Fixture onChange={onChange} maxSpanDays={2} />)
    openPicker()
    expect(screen.getByRole('button', { name: 'Последние 7 дней' })).toBeDisabled()
    const apply = screen.getByRole('button', { name: 'Применить' })
    enterRange('31.11.2026 10:00', '11.12.2026 13:00')
    fireEvent.click(apply)
    expect(screen.getByRole('alert')).toHaveTextContent('Введите дату и время')
    expect(screen.getByLabelText('Начало')).toHaveAttribute('aria-invalid', 'true')
    enterRange('11.12.2026 14:00', '11.12.2026 13:00')
    expect(screen.getByRole('alert')).toHaveTextContent('Начало должно быть раньше конца')
    enterRange('11.12.2026 14:00', '12.12.2026 13:00')
    expect(screen.getByRole('alert')).toHaveTextContent('позже текущего времени')
    enterRange('07.12.2026 14:00', '11.12.2026 13:00')
    expect(screen.getByRole('alert')).toHaveTextContent('не должна превышать 2 дн.')
    expect(onChange).not.toHaveBeenCalled()
    enterRange('11.12.2026 09:00', '11.12.2026 13:00')
    fireEvent.click(screen.getByRole('button', { name: 'Сейчас' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    fireEvent.keyDown(screen.getByLabelText('Конец'), { key: 'Enter' })
    expect(onChange).toHaveBeenCalledWith(absolute(new Date(2026, 11, 11, 9), now))
    expect(screen.getByRole('button', { name: '11 дек., 09:00 – 18:00' })).toBeVisible()
  })

  it('selects a calendar range in reverse order and clamps today to now', () => {
    const onChange = vi.fn()
    render(<Fixture onChange={onChange} />)
    openPicker()
    fireEvent.click(screen.getByRole('button', { name: 'Календарь' }))
    const grid = within(screen.getByRole('grid', { name: /декабрь/i }))
    expect(grid.getAllByRole('columnheader')[0]).toHaveAccessibleName('понедельник')
    expect(grid.getByRole('button', { name: /12 декабря/ })).toBeDisabled()
    const today = grid.getByRole('button', { name: /11 декабря/ })
    expect(today).toHaveAttribute('aria-current', 'date')
    fireEvent.click(today)
    const apply = screen.getByRole('button', { name: 'Применить' })
    expect(apply).toBeDisabled()
    fireEvent.keyDown(today, { key: 'ArrowLeft' })
    const previous = grid.getByRole('button', { name: /10 декабря/ })
    expect(previous).toHaveFocus()
    fireEvent.click(previous)
    expect(previous.parentElement).toHaveAttribute('aria-selected', 'true')
    expect(today.parentElement).toHaveAttribute('aria-selected', 'true')
    fireEvent.click(apply)
    expect(onChange).toHaveBeenCalledWith(absolute(new Date(2026, 11, 10), now))
  })

  it.each([
    ['uz', 'Oxirgi 24 soat', 'Taqvim', 'dushanba', '7', '13'],
    ['uz-Latn-UZ', 'Last 24 hours', 'Calendar', 'dushanba', '7', '13'],
    ['uz-UZ', 'Last 24 hours', 'Calendar', 'dushanba', '7', '13'],
    ['UZ-lAtN-uz', 'Last 24 hours', 'Calendar', 'dushanba', '7', '13'],
    ['ru', 'Последние 24 часа', 'Календарь', 'понедельник', '7', '13'],
    ['ru-RU', 'Last 24 hours', 'Calendar', 'понедельник', '7', '13'],
    ['en', 'Last 24 hours', 'Calendar', 'Sunday', '6', '12'],
  ])('starts the calendar week and navigates to its ends for %s', (language, trigger, calendar, weekday, first, last) => {
    const { Provider: CalendarProvider } = createI18n({}, {
      storageKey: 'test.time-range-calendar-language',
      languages: [language],
    })
    render(<CalendarProvider><Fixture allowFuture /></CalendarProvider>)
    fireEvent.click(screen.getByRole('button', { name: trigger }))
    fireEvent.click(screen.getByRole('button', { name: calendar }))

    const grid = within(screen.getByRole('grid'))
    expect(grid.getAllByRole('columnheader')[0]).toHaveAccessibleName(weekday)

    const december10 = grid.getByText('10', { selector: 'button' })
    december10.focus()
    fireEvent.keyDown(december10, { key: 'Home' })
    expect(grid.getByText(first, { selector: 'button' })).toHaveFocus()

    december10.focus()
    fireEvent.keyDown(december10, { key: 'End' })
    expect(grid.getByText(last, { selector: 'button' })).toHaveFocus()
  })

  it('updates retention as the start changes without blocking apply', () => {
    const onChange = vi.fn()
    render(<Fixture retentionDays={7} onChange={onChange} />)
    const panel = openPicker()
    expect(within(panel).getByRole('status')).toHaveTextContent('Хранение: 7 дн')
    enterRange('01.12.2026 09:00', '11.12.2026 09:00')
    expect(within(panel).getByRole('status')).toHaveTextContent('Старше глубины хранения (7 дн)')
    expect(panel).toHaveTextContent(/UTC[+-]\d\d:\d\d/)
    fireEvent.click(within(panel).getByRole('button', { name: 'Применить' }))
    expect(onChange).toHaveBeenCalledOnce()
  })

  it.each([['Drawer', Drawer], ['Dialog', Dialog]] as const)('keeps the popover in the %s focus scope and restores trigger focus', async (_name, Modal) => {
    const onClose = vi.fn()
    render(<Modal open title="Фильтры" onClose={onClose}><Fixture /></Modal>)
    const modal = screen.getByRole('dialog', { name: 'Фильтры' })
    const trigger = within(modal).getByRole('button', { name: 'Последние 24 часа' })
    const panel = openPicker()
    expect(modal).toContainElement(panel)
    expect(panel).toHaveAttribute('data-modal-popover')
    const start = within(panel).getByLabelText('Начало')
    expect(start).toHaveFocus()
    fireEvent.keyDown(start, { key: 'Escape' })
    await waitFor(() => expect(trigger).toHaveFocus())
    expect(onClose).not.toHaveBeenCalled()
  })

  it('saves three distinct manual ranges across mounts and recalls a range', () => {
    const onChange = vi.fn()
    const view = render(<TimeRangePicker value={initial} onChange={onChange} recentStorageKey={storageKey} />)
    const first = openPicker()
    expect(within(first).queryByText('Недавние')).not.toBeInTheDocument()
    fireEvent.keyDown(within(first).getByLabelText('Начало'), { key: 'Escape' })
    for (const day of [5, 6, 7, 8, 8]) {
      openPicker()
      enterRange(`0${day}.12.2026 09:00`, `0${day}.12.2026 18:00`)
      fireEvent.click(screen.getByRole('button', { name: 'Применить' }))
    }
    view.unmount()
    render(<TimeRangePicker value={initial} onChange={onChange} recentStorageKey={storageKey} />)
    const recent = within(openPicker()).getByRole('region', { name: 'Недавние' })
    expect(within(recent).getAllByRole('button')).toHaveLength(3)
    fireEvent.click(within(recent).getByRole('button', { name: '6 дек., 09:00 – 18:00' }))
    expect(onChange).toHaveBeenLastCalledWith(absolute(new Date(2026, 11, 6, 9), new Date(2026, 11, 6, 18)))
  })

  it('disables the whole control when requested and tolerates corrupt storage', () => {
    localStorage.setItem(storageKey, '{')
    const { rerender } = render(<TimeRangePicker value={initial} onChange={vi.fn()} recentStorageKey={storageKey} disabled />)
    expect(screen.getAllByRole('button').every(button => (button as HTMLButtonElement).disabled)).toBe(true)
    rerender(<TimeRangePicker value={initial} onChange={vi.fn()} recentStorageKey={storageKey} />)
    expect(within(openPicker()).queryByRole('region', { name: 'Недавние' })).not.toBeInTheDocument()
  })
})

it('uses the provider fallback for a custom preset in the trigger and the list', () => {
  const { Provider: Uzbek } = createI18n({}, {
    storageKey: 'range-fallback-language', languages: ['ru', 'en', 'uz'],
    defaultLanguage: 'uz', fallbackLanguage: 'ru',
  })
  render(<Uzbek><Fixture value={{ kind: 'preset', preset: 'custom', durationMs: 9000 }}
    presets={[{ id: 'custom', durationMs: 9000, label: { ru: 'Русский', en: 'English' } }]} /></Uzbek>)
  fireEvent.click(screen.getByRole('button', { name: 'Русский' }))
  const picker = screen.getByRole('dialog', { name: 'Vaqt oralig‘i' })
  expect(within(picker).getByRole('button', { name: 'Русский' })).toBeVisible()
  expect(within(picker).queryByText('English')).not.toBeInTheDocument()
})
