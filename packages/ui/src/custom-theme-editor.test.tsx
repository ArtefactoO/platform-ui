import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { generateTheme, themeContrasts } from '@sintezza/platform-ui-core'
import { afterEach, expect, it, vi } from 'vitest'
import { copyText } from './clipboard'
import { CustomThemeEditor } from './custom-theme-editor'

vi.mock('./clipboard', () => ({ copyText: vi.fn() }))

const initialTheme = { accent: '#FF0000', tintSurfaces: false }
const hexInput = () => screen.getByRole('textbox', { name: 'Цвет акцента в HEX' })

function editor(overrides: Partial<React.ComponentProps<typeof CustomThemeEditor>> = {}) {
  const onApply = vi.fn()
  const onReset = vi.fn()
  render(<CustomThemeEditor contrast="balanced" initialTheme={initialTheme} onApply={onApply} onReset={onReset} {...overrides} />)
  return { onApply, onReset }
}

function drag(element: HTMLElement, start: [number, number], end: [number, number]) {
  const capture = new Set<number>()
  Object.assign(element, {
    setPointerCapture: vi.fn((id: number) => capture.add(id)),
    hasPointerCapture: (id: number) => capture.has(id),
    releasePointerCapture: vi.fn((id: number) => capture.delete(id)),
    getBoundingClientRect: () => new DOMRect(10, 10, 100, 100),
  })
  const pointer = { pointerId: 1, isPrimary: true }
  fireEvent.pointerDown(element, { ...pointer, clientX: start[0], clientY: start[1] })
  fireEvent.pointerMove(element, { ...pointer, clientX: end[0], clientY: end[1] })
  fireEvent.pointerUp(element, { ...pointer, clientX: end[0], clientY: end[1] })
  expect(element.setPointerCapture).toHaveBeenCalledWith(1)
  expect(element.releasePointerCapture).toHaveBeenCalledWith(1)
}

afterEach(() => {
  delete document.documentElement.dataset.theme
  vi.resetAllMocks()
})

it('drags the SV pad with capture and adjusts saturation and brightness with arrows', async () => {
  const user = userEvent.setup()
  editor()
  const pad = screen.getByRole('slider', { name: 'Насыщенность и яркость' })
  drag(pad, [30, 30], [60, 60])
  expect(pad).toHaveFocus()
  expect(pad).toHaveAttribute('aria-valuenow', '50')
  expect(pad).toHaveAttribute('aria-valuetext', '#804040, насыщенность 50%, яркость 50%')
  await user.keyboard('{ArrowLeft}{Shift>}{ArrowUp}{/Shift}')
  expect(pad).toHaveAttribute('aria-valuenow', '49')
  expect(pad).toHaveAttribute('aria-valuetext', '#994E4E, насыщенность 49%, яркость 60%')
  expect(hexInput()).toHaveValue('#994E4E')
})

it('drags hue and handles arrows, Shift, PageUp/PageDown and Home/End', async () => {
  const user = userEvent.setup()
  editor()
  const hue = screen.getByRole('slider', { name: 'Цветовой тон' })
  drag(hue, [10, 20], [60, 20])
  expect(hue).toHaveAttribute('aria-valuenow', '180')
  expect(hexInput()).toHaveValue('#00FFFF')
  await user.keyboard('{PageUp}{ArrowRight}{Shift>}{ArrowLeft}{/Shift}')
  expect(hue).toHaveAttribute('aria-valuenow', '201')
  await user.keyboard('{PageDown}')
  expect(hue).toHaveAttribute('aria-valuenow', '171')
  await user.keyboard('{End}{ArrowRight}')
  expect(hue).toHaveAttribute('aria-valuenow', '360')
  await user.keyboard('{Home}')
  expect(hue).toHaveAttribute('aria-valuenow', '0')
  expect(hexInput()).toHaveValue('#FF0000')
})

it('keeps the previous preview on invalid drafts, normalizes shorthand, and applies swatches and tint', async () => {
  const user = userEvent.setup()
  const { onApply } = editor()
  const input = hexInput()
  fireEvent.change(input, { target: { value: 'abc' } })
  expect(input).toHaveValue('abc')
  fireEvent.blur(input)
  expect(input).toHaveValue('#AABBCC')
  fireEvent.change(input, { target: { value: '#12zz' } })
  expect(input).toHaveValue('#12zz')
  expect(screen.getByRole('slider', { name: 'Насыщенность и яркость' })).toHaveAttribute('aria-valuetext', expect.stringContaining('#AABBCC'))
  fireEvent.blur(input)
  expect(input).toHaveValue('#AABBCC')
  fireEvent.change(input, { target: { value: '#123456' } })
  fireEvent.blur(input)
  expect(input).toHaveValue('#123456')

  const swatch = screen.getByRole('button', { name: 'Выбрать цвет #10B981' })
  await user.click(swatch)
  expect(swatch).toHaveAttribute('aria-pressed', 'true')
  expect(input).toHaveValue('#10B981')
  const tint = screen.getByRole('switch', { name: 'Тонировать поверхности' })
  await user.click(tint)
  expect(tint).toBeChecked()
  await user.click(screen.getByRole('button', { name: 'Применить тему' }))
  expect(onApply).toHaveBeenCalledWith({ accent: '#10B981', tintSurfaces: true })
})

it('displays the computed accent for a numeric hue and preserves it when only tint changes', async () => {
  const user = userEvent.setup()
  const theme = { accent: 140 }
  document.documentElement.dataset.theme = 'dark'
  const { onApply } = editor({ initialTheme: theme })
  expect(hexInput()).toHaveValue(generateTheme({ ...theme, mode: 'dark', contrast: 'balanced' }).accent.toUpperCase())
  await user.click(screen.getByRole('switch', { name: 'Тонировать поверхности' }))
  await user.click(screen.getByRole('button', { name: 'Применить тему' }))
  expect(onApply).toHaveBeenLastCalledWith({ accent: 140, tintSurfaces: true })
  await user.click(screen.getByRole('button', { name: 'Выбрать цвет #3B82F6' }))
  await user.click(screen.getByRole('button', { name: 'Применить тему' }))
  expect(onApply).toHaveBeenLastCalledWith({ accent: '#3B82F6', tintSurfaces: true })
})

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map(i => {
    const channel = Number.parseInt(hex.slice(i, i + 2), 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

it.each((['dark', 'light'] as const).flatMap(mode => themeContrasts.map(contrast => ({ mode, contrast }))))(
  'uses accessible preview tokens on $mode / $contrast', ({ mode, contrast }) => {
    document.documentElement.dataset.theme = mode
    const theme = { accent: '#10B981', tintSurfaces: true }
    editor({ contrast, initialTheme: theme })
    const preview = generateTheme({ ...theme, mode, contrast })
    const primary = screen.getByText('Применить', { selector: 'span' })
    const panel = screen.getByText('Предпросмотр').parentElement!
    expect(panel).toHaveStyle({ backgroundColor: preview.panel, borderColor: preview.line, color: preview.text })
    expect(primary).toHaveStyle({ backgroundColor: preview.accent, color: preview['accent-ink'] })
    expect(screen.getByText('Отменить', { selector: 'span' })).toHaveStyle({ borderColor: preview['line-strong'] })
    expect(screen.getByText('Активно', { selector: 'span' })).toHaveStyle({ color: preview['accent-text'] })
    expect(within(panel).queryAllByRole('button')).toHaveLength(0)
    for (const [ink, fill] of [[preview['accent-ink'], preview.accent], [preview.text, preview.panel]]) {
      const [dark, light] = [luminance(ink), luminance(fill)].sort((a, b) => a - b)
      expect((light + 0.05) / (dark + 0.05)).toBeGreaterThanOrEqual(4.5)
    }
  },
)

it('applies a recent theme in one click and removes via a separate sibling button', async () => {
  const user = userEvent.setup()
  const activeTheme = { accent: '#3B82F6', tintSurfaces: true }
  const onRemoveRecent = vi.fn()
  const { onApply } = editor({ recentThemes: [activeTheme, initialTheme], activeTheme, onRemoveRecent })
  const active = screen.getByRole('button', { name: '#3B82F6 с тонированием' })
  const remove = screen.getByRole('button', { name: 'Убрать #3B82F6 с тонированием из недавних' })
  expect(active).toHaveAttribute('aria-pressed', 'true')
  expect(active.parentElement).toBe(remove.parentElement)
  await user.click(remove)
  expect(onRemoveRecent).toHaveBeenCalledExactlyOnceWith(activeTheme)
  expect(screen.getByRole('slider', { name: 'Насыщенность и яркость' })).toHaveFocus()
  expect(onApply).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: '#FF0000' }))
  expect(onApply).toHaveBeenCalledExactlyOnceWith(initialTheme)
})

it('discloses import, handles invalid and valid strings, and reports copy status', async () => {
  const user = userEvent.setup()
  const { onApply, onReset } = editor()
  const toggle = screen.getByRole('button', { name: 'Импорт строки темы' })
  expect(toggle).toHaveAttribute('aria-expanded', 'false')
  expect(screen.queryByRole('textbox', { name: 'Строка темы' })).not.toBeInTheDocument()
  await user.click(toggle)
  expect(toggle).toHaveAttribute('aria-expanded', 'true')
  const field = screen.getByRole('textbox', { name: 'Строка темы' })
  fireEvent.change(field, { target: { value: 'invalid' } })
  await user.click(screen.getByRole('button', { name: 'Импортировать' }))
  expect(screen.getByRole('alert')).toHaveTextContent('Строка темы не распознана')
  fireEvent.change(field, { target: { value: 'pui1:#123456:1' } })
  fireEvent.keyDown(field, { key: 'Enter' })
  expect(hexInput()).toHaveValue('#123456')
  expect(onApply).not.toHaveBeenCalled()
  await user.click(toggle)
  expect(field).not.toBeVisible()
  const copy = screen.getByRole('button', { name: 'Скопировать тему' })
  await user.click(copy)
  expect(copyText).toHaveBeenCalledExactlyOnceWith('pui1:#123456:1')
  expect(screen.getByRole('status')).toBeVisible()
  vi.mocked(copyText).mockRejectedValueOnce(new Error('Clipboard unavailable'))
  await user.click(copy)
  expect(screen.getByRole('status')).toHaveTextContent(/не удалось/i)
  await user.click(screen.getByRole('button', { name: 'Сбросить тему' }))
  expect(onReset).toHaveBeenCalledOnce()
})
