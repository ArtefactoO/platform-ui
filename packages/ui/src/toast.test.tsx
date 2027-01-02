import { createI18n } from '@sintezza/platform-ui-core/i18n'
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { axe } from 'vitest-axe'

const motionPreference = vi.hoisted(() => ({ reduced: false, present: undefined as boolean | undefined }))
vi.mock('motion/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('motion/react')>()
  return {
    ...actual,
    useIsPresent: () => {
      const isPresent = actual.useIsPresent()
      return motionPreference.present ?? isPresent
    },
  }
})
vi.mock('./motion-preference', async (importOriginal) => ({
  ...await importOriginal<typeof import('./motion-preference')>(),
  useReducedMotion: () => motionPreference.reduced,
}))
import { SaveBar } from './save-bar'
import { ToastProvider, useNotificationFeed, useToast, type ToastPosition } from './toast'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  motionPreference.reduced = false
  motionPreference.present = undefined
})

function Trigger({ onUndo }: { onUndo?: () => void }) {
  const toast = useToast()
  return (
    <button
      type="button"
      onClick={() => toast.show({
        message: 'Роль admin снята',
        action: onUndo === undefined ? undefined : { label: 'Вернуть', onAct: onUndo },
      })}
    >
      снять
    </button>
  )
}

describe('уведомления с отменой', () => {
  it('предлагает вернуть только что снятое', async () => {
    const undo = vi.fn()
    render(<ToastProvider><Trigger onUndo={undo} /></ToastProvider>)

    await userEvent.click(screen.getByRole('button', { name: 'снять' }))
    expect(screen.getByText('Роль admin снята')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Вернуть' }))
    expect(undo).toHaveBeenCalledOnce()
    // Уведомление уходит: отмена уже запущена, второй раз её жать нечего.
    await waitFor(() => expect(screen.queryByText('Роль admin снята')).not.toBeInTheDocument())
  })

  it('закрывается вручную', async () => {
    render(<ToastProvider><Trigger /></ToastProvider>)

    await userEvent.click(screen.getByRole('button', { name: 'снять' }))
    await userEvent.click(screen.getByRole('button', { name: 'Закрыть уведомление' }))

    await waitFor(() => expect(screen.queryByText('Роль admin снята')).not.toBeInTheDocument())
  })

  it('закрывается с клавиатуры без запуска действия отмены', async () => {
    const user = userEvent.setup()
    const undo = vi.fn()
    render(<ToastProvider><Trigger onUndo={undo} /></ToastProvider>)
    await user.click(screen.getByRole('button', { name: 'снять' }))
    const close = screen.getByRole('button', { name: 'Закрыть уведомление' })
    expect(close).toHaveClass('ui-control-feedback', 'ui-touch-target')
    close.focus()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(screen.queryByText('Роль admin снята')).not.toBeInTheDocument())
    expect(undo).not.toHaveBeenCalled()
  })

  it('показывает итог сразу и сохраняет отмену при reduced motion', async () => {
    motionPreference.reduced = true
    const user = userEvent.setup()
    const undo = vi.fn()
    render(<ToastProvider><Trigger onUndo={undo} /></ToastProvider>)
    await user.click(screen.getByRole('button', { name: 'снять' }))
    expect(screen.getByRole('status')).toHaveStyle({ opacity: '1' })
    await user.click(screen.getByRole('button', { name: 'Вернуть' }))
    expect(undo).toHaveBeenCalledOnce()
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())
  })

  // Уведомление вспомогательное: без провайдера действие обязано работать.
  it('не ломает действие вне провайдера', async () => {
    render(<Trigger />)

    await userEvent.click(screen.getByRole('button', { name: 'снять' }))
    expect(screen.queryByText('Роль admin снята')).not.toBeInTheDocument()
  })
})

function setupToast(position?: ToastPosition, maxVisible?: number, defaultLanguage: 'ru' | 'en' = 'ru') {
  let api!: ReturnType<typeof useToast>
  function CaptureToast() {
    api = useToast()
    return <button type="button">Вне стека</button>
  }
  const { Provider } = createI18n({}, { storageKey: 'toast-test-language-' + defaultLanguage, defaultLanguage })
  render(<Provider><ToastProvider position={position} maxVisible={maxVisible}><CaptureToast /></ToastProvider></Provider>)
  return api
}

function advance(ms: number) {
  act(() => vi.advanceTimersByTime(ms))
}

describe('стек уведомлений', () => {
  it('показывает четыре тона, заголовок, описание и прежнее сообщение', () => {
    const toast = setupToast(undefined, 4)
    act(() => {
      toast.show({ message: 'Операция запущена' })
      toast.show({ tone: 'success', title: 'Готово', description: 'Параметры применены' })
      toast.show({ tone: 'warning', message: 'Лимит близок' })
      toast.show({ tone: 'danger', message: 'Ошибка запроса' })
    })

    const [warning, success, info] = screen.getAllByRole('status')
    expect(info).toHaveTextContent('Операция запущена')
    expect(info).toHaveAttribute('aria-live', 'polite')
    expect(within(success).getByText('Готово')).toHaveClass('font-semibold')
    expect(within(success).getByText('Параметры применены')).toHaveClass('text-muted')
    const danger = screen.getByRole('alert')
    expect(danger).toHaveAttribute('aria-live', 'assertive')
    for (const [card, color] of [
      [info, 'bg-info'], [success, 'bg-ok'], [warning, 'bg-warn'], [danger, 'bg-danger'],
    ] as const) {
      const rail = card.querySelector('[data-slot="toast-rail"]')
      expect(rail).toHaveAttribute('aria-hidden', 'true')
      expect(rail).toHaveClass(color)
      expect(card.querySelector('[data-slot="toast-progress"]')).toHaveClass(color)
      expect(card.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    }
  })

  it('закрывает обычный тост и тост с действием через 7000 мс', () => {
    vi.useFakeTimers()
    const toast = setupToast()
    act(() => {
      toast.show({ message: 'Без действия', tone: 'danger' })
      toast.show({ message: 'С действием', action: { label: 'Вернуть', onAct: vi.fn() } })
    })
    expect(screen.getByRole('status').querySelector('[data-slot="toast-progress"]')).toBeInTheDocument()
    advance(6999)
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toBeInTheDocument()
    advance(1)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it.each([0, null, Infinity])('держит тост без автозакрытия при duration=%s', (duration) => {
    vi.useFakeTimers()
    const toast = setupToast()
    act(() => { toast.show({ message: 'Ждём решения', duration }) })
    advance(20_000)
    expect(screen.getByRole('status')).toHaveTextContent('Ждём решения')
    expect(screen.getByRole('status').querySelector('[data-slot="toast-progress"]')).not.toBeInTheDocument()
  })

  it('скрывает индикатор времени при reduced motion, сохраняя автозакрытие', () => {
    vi.useFakeTimers()
    motionPreference.reduced = true
    const toast = setupToast()
    act(() => { toast.show({ message: 'Подключение установлено', duration: 1000 }) })
    expect(screen.getByRole('status').querySelector('[data-slot="toast-progress"]')).not.toBeInTheDocument()
    advance(1000)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('приостанавливает отсчёт под курсором и продолжает с остатка', () => {
    vi.useFakeTimers()
    const toast = setupToast()
    act(() => { toast.show({ message: 'Прочитайте это', duration: 1000 }) })
    const card = screen.getByRole('status')
    advance(300)
    fireEvent.mouseEnter(card)
    advance(5000)
    expect(card).toBeInTheDocument()
    fireEvent.mouseLeave(card)
    advance(699)
    expect(screen.getByRole('status')).toBe(card)
    advance(1)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('продолжает отсчёт только после ухода и курсора, и фокуса за пределы карточки', () => {
    vi.useFakeTimers()
    const toast = setupToast()
    act(() => {
      toast.show({ message: 'Действие выполнено', duration: 1000, action: { label: 'Вернуть', onAct: vi.fn() } })
    })
    const card = screen.getByRole('status')
    advance(400)
    fireEvent.mouseEnter(card)
    act(() => screen.getByRole('button', { name: 'Вернуть' }).focus())
    fireEvent.mouseLeave(card)
    advance(4000)
    act(() => screen.getByRole('button', { name: 'Закрыть уведомление' }).focus())
    advance(4000)
    expect(screen.getByRole('status')).toBe(card)
    act(() => screen.getByRole('button', { name: 'Вне стека' }).focus())
    advance(599)
    expect(screen.getByRole('status')).toBe(card)
    advance(1)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('показывает три последних уведомления сверху, сохраняет очередь и очищает её кнопкой', () => {
    vi.useFakeTimers()
    const toast = setupToast()
    act(() => {
      toast.show({ message: 'Первое', duration: 1000 })
      toast.show({ id: 'second', message: 'Второе', duration: null })
      toast.show({ message: 'Третье', duration: null })
      toast.show({ message: 'Четвёртое', duration: null })
      toast.show({ message: 'Пятое', duration: null })
    })
    const statuses = screen.getAllByRole('status')
    expect(statuses.map((card) => card.textContent)).toEqual(['Пятое', 'Четвёртое', 'Третье'])
    expect(screen.getByText('Еще 2')).toBeInTheDocument()

    advance(5000)
    fireEvent.click(within(statuses[0]).getByRole('button', { name: 'Закрыть уведомление' }))
    expect(screen.getByText('Второе')).toBeInTheDocument()
    expect(screen.getByText('Еще 1')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Скрыть все' }))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Скрыть все' })).not.toBeInTheDocument()
  })

  it('приостанавливает таймер скрытого тоста и возобновляет его после освобождения места', () => {
    vi.useFakeTimers()
    const toast = setupToast(undefined, 1, 'en')
    act(() => { toast.show({ message: 'First', duration: 1000 }) })
    advance(400)
    let id = ''
    act(() => { id = toast.show({ message: 'Newest', duration: 0 }) })
    advance(5000)
    expect(screen.getByText('1 more')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Dismiss all' })).toBeInTheDocument()
    act(() => toast.dismiss(id))
    expect(screen.getByRole('status')).toHaveTextContent('First')
    advance(599)
    expect(screen.getByRole('status')).toBeInTheDocument()
    advance(1)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('возвращает строковый ID, обновляет тост по ID и запускает таймер заново', () => {
    vi.useFakeTimers()
    const toast = setupToast()
    let id = ''
    act(() => { id = toast.show({ message: 'Запрос отправлен', duration: 1000 }) })
    expect(id).toEqual(expect.any(String))
    expect(id).not.toBe('')
    advance(600)
    act(() => {
      expect(toast.show({ id, title: 'Запрос выполнен', duration: 1000 })).toBe(id)
    })
    advance(500)
    expect(screen.getAllByRole('status')).toHaveLength(1)
    expect(screen.getByRole('status')).toHaveTextContent('Запрос выполнен')
    expect(screen.queryByText('Запрос отправлен')).not.toBeInTheDocument()
    act(() => toast.dismiss(id))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('не удаляет обновление с тем же ID, показанное из действия', () => {
    const toast = setupToast()
    act(() => {
      toast.show({
        id: 'operation',
        message: 'Операция выполнена',
        action: {
          label: 'Вернуть',
          onAct: () => toast.show({ id: 'operation', message: 'Операция отменена' }),
        },
      })
    })
    fireEvent.click(screen.getByRole('button', { name: 'Вернуть' }))
    expect(screen.getAllByRole('status')).toHaveLength(1)
    expect(screen.getByRole('status')).toHaveTextContent('Операция отменена')
    act(() => toast.dismissAll())
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it.each([
    [undefined, 'bottom-right', 'sm:right-4'],
    ['top-right', 'top-right', 'top-[var(--ui-toast-top,4rem)]'],
    ['bottom-right', 'bottom-right', 'sm:right-4'],
    ['bottom-center', 'bottom-center', 'sm:left-1/2'],
  ] as const)('применяет позицию %s', (position, resolved, className) => {
    setupToast(position)
    const region = screen.getByRole('region', { name: 'Уведомления' })
    expect(region).toHaveAttribute('data-position', resolved)
    expect(region).toHaveClass('inset-x-3', className)
  })
})

describe('уведомления о ходе операции', () => {
  beforeEach(() => { motionPreference.reduced = true })

  it.each(['top-right', 'bottom-right'] as const)('сохраняет порядок и DOM-узел при обновлении (%s)', position => {
    const toast = setupToast(position)
    act(() => {
      toast.show({ id: 'operation', title: 'Операция запущена', loading: true })
      toast.show({ title: 'Новое уведомление' })
    })
    const operation = screen.getByRole('progressbar').closest('[role="status"]')
    act(() => toast.show({ id: 'operation', tone: 'success', title: 'Операция завершена' }))
    const [newest, updated] = screen.getAllByRole('status')
    expect(newest).toHaveTextContent('Новое уведомление')
    expect(updated).toBe(operation)
    expect(updated).toHaveTextContent('Операция завершена')
    expect(screen.getByRole('region')).toHaveClass(position === 'top-right' ? 'flex-col' : 'flex-col-reverse')
    if (position === 'bottom-right') {
      expect(screen.getByRole('region')).toHaveAttribute('data-bottom-visible', 'true')
    }
  })

  it('не продвигает обновленный тост из очереди', () => {
    const toast = setupToast(undefined, 1)
    act(() => {
      toast.show({ id: 'queued', title: 'В очереди' })
      toast.show({ id: 'visible', title: 'На экране' })
      toast.show({ id: 'queued', title: 'Обновление в очереди', loading: true })
    })
    expect(screen.queryByText('Обновление в очереди')).not.toBeInTheDocument()
    act(() => toast.dismiss('visible'))
    expect(screen.getByText('Обновление в очереди')).toBeVisible()
  })

  it('продолжает показывать ход операции и включает отсчет после завершения', () => {
    vi.useFakeTimers()
    const toast = setupToast()
    const startedAt = Date.now()
    act(() => toast.show({ id: 'live', loading: true, startedAt, title: 'Синхронизация' }))
    expect(screen.getByRole('progressbar')).not.toHaveAttribute('aria-valuenow')
    expect(screen.getByRole('progressbar').firstElementChild).toHaveClass('bg-info')
    act(() => toast.show({ id: 'live', loading: true, startedAt, title: 'Синхронизация', progress: 10 }))
    expect(screen.getByRole('progressbar').firstElementChild).toHaveClass('bg-info')
    advance(9_000)
    expect(screen.getByRole('timer')).toHaveTextContent('Прошло 00:09')
    act(() => toast.show({
      id: 'live', loading: true, startedAt: new Date(startedAt).toISOString(),
      title: 'Синхронизация', progress: { value: 42, label: 'Обработано', tone: 'ok' },
    }))
    const progress = screen.getByRole('progressbar', { name: 'Обработано' })
    expect(progress).toHaveAttribute('aria-valuenow', '42')
    expect(progress.firstElementChild).toHaveClass('bg-ok')
    act(() => toast.show({ id: 'live', loading: false, title: 'Готово', tone: 'success', progress: 100 }))
    expect(screen.queryByRole('timer')).not.toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100')
    advance(6_999)
    expect(screen.getByText('Готово')).toBeVisible()
    advance(1)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('учитывает явно заданное время показа и пропускает некорректный таймер', () => {
    vi.useFakeTimers()
    const toast = setupToast()
    act(() => toast.show({ id: 'live', title: 'В работе', loading: true, duration: 100, startedAt: 'invalid' }))
    expect(screen.queryByRole('timer')).not.toBeInTheDocument()
    advance(100)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    act(() => toast.show({ id: 'live', title: 'В работе', loading: true, duration: 0 }))
    act(() => toast.show({ id: 'live', title: 'Готово', loading: false, duration: null }))
    advance(10_000)
    expect(screen.getByText('Готово')).toBeVisible()
  })

  it('показывает действия вместе и закрывает тост только по явному действию', () => {
    const toast = setupToast()
    const undo = vi.fn()
    const inspect = vi.fn()
    act(() => toast.show({
      title: 'Подключение отключено',
      action: { label: 'Вернуть', onAct: undo },
      actions: [{ label: 'Открыть журнал', onAct: inspect, variant: 'ghost', keepOpen: true }],
    }))
    fireEvent.click(screen.getByRole('button', { name: 'Открыть журнал' }))
    expect(inspect).toHaveBeenCalledOnce()
    expect(screen.getByRole('status')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Вернуть' }))
    expect(undo).toHaveBeenCalledOnce()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it.each(['outline', 'ghost'] as const)('сохраняет компактное действие %s и ограничивает его ширину', (variant) => {
    const toast = setupToast()
    act(() => toast.show({ title: 'Операция завершена', action: { label: 'Открыть', onAct: vi.fn(), variant } }))
    const action = screen.getByRole('button', { name: 'Открыть' })
    expect(action).toHaveClass('min-h-7', 'max-w-[45%]', 'shrink-0')
    expect(action.firstElementChild).toHaveClass('rounded-md', 'group-hover:bg-panel2', 'group-active:bg-selected',
      'group-focus-visible:outline-focus')
    if (variant === 'outline') {
      expect(action.firstElementChild).toHaveClass('border-control', 'bg-transparent', 'group-hover:border-control-hover')
    } else {
      expect(action.firstElementChild).toHaveClass('text-muted', 'group-hover:text-text')
    }
  })

  it('приостанавливает отсчет, пока детали открыты, и сохраняет остаток', () => {
    vi.useFakeTimers()
    const toast = setupToast(undefined, undefined, 'en')
    act(() => toast.show({ title: 'Batch finished', duration: 1_000, details: <p>Error list</p> }))
    advance(400)
    const toggle = screen.getByRole('button', { name: 'Details' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('paragraph')).not.toBeInTheDocument()
    fireEvent.click(toggle)
    expect(toggle).toHaveAccessibleName('Hide details')
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(document.getElementById(toggle.getAttribute('aria-controls')!)).toHaveTextContent('Error list')
    advance(2_000)
    expect(screen.getByRole('status')).toBeVisible()
    fireEvent.click(toggle)
    advance(599)
    expect(screen.getByRole('status')).toBeVisible()
    advance(1)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('показывает разбивку и раскрытые детали, проходит axe в состояниях работы и результата', async () => {
    const toast = setupToast()
    act(() => toast.show({ id: 'bulk', title: 'Массовая операция', loading: true, startedAt: Date.now() }))
    const viewport = screen.getByRole('region')
    expect((await axe(viewport)).violations).toEqual([])
    act(() => toast.show({
      id: 'bulk', title: 'Массовая операция', tone: 'danger', duration: null,
      progress: { label: 'Итог', segments: [
        { id: 'done', value: 8, label: 'Готово', tone: 'success' },
        { id: 'failed', value: 2, label: 'Ошибки', tone: 'danger' },
      ] },
      details: <p>Проверьте параметры двух записей.</p>,
      detailsLabel: 'Показать ошибки',
      defaultDetailsOpen: true,
    }))
    // defaultDetailsOpen applies on the card's first render.
    const toggle = screen.getByRole('button', { name: 'Показать ошибки' })
    fireEvent.click(toggle)
    expect(screen.getByRole('group', { name: 'Итог' })).toHaveTextContent('Ошибки 2')
    expect(screen.getByText('Проверьте параметры двух записей.')).toBeVisible()
    expect((await axe(viewport)).violations).toEqual([])
    fireEvent.click(toggle)
    expect((await axe(viewport)).violations).toEqual([])
  })

  it.each(['top-right', 'bottom-right'] as const)('делает длинный список доступным для прокрутки в %s', position => {
    const toast = setupToast(position)
    act(() => {
      toast.show({ title: 'Соседнее уведомление', duration: null })
      toast.show({
        title: 'Массовая операция',
        loading: true,
        details: <ol>{Array.from({ length: 100 }, (_, index) => <li key={index}>Запись {index + 1}</li>)}</ol>,
      })
    })
    expect(screen.queryByRole('group', { name: 'Детали уведомления' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Подробнее' }))
    const details = screen.getByRole('group', { name: 'Детали уведомления' })
    expect(details).toHaveAttribute('tabindex', '0')
    expect(details).toHaveClass('max-h-[min(14rem,40dvh)]', 'overflow-y-auto')
    expect(within(details).getAllByRole('listitem')).toHaveLength(100)
    expect(within(details).getByText('Запись 100')).toBeInTheDocument()
    expect(screen.getByRole('region')).toHaveClass('overflow-y-auto')
    expect(screen.getByRole('button', { name: 'Свернуть' })).toBeVisible()
    expect(screen.getAllByRole('button', { name: 'Закрыть уведомление' })).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: 'Свернуть' }))
    expect(details).toHaveAttribute('tabindex', '-1')
    expect(screen.queryByRole('group', { name: 'Детали уведомления' })).not.toBeInTheDocument()
  })

  it.each(['Подробнее', 'Открыть журнал', 'Закрыть уведомление'])(
    'после обновления проверяет фактический фокус на «%s»',
    name => {
      vi.useFakeTimers()
      const toast = setupToast()
      act(() => toast.show({
        id: 'operation',
        title: 'В работе',
        loading: true,
        actions: [{ label: 'Открыть журнал', onAct: vi.fn() }],
        details: <p>Подробности</p>,
      }))
      const focusedButton = screen.getByRole('button', { name })
      act(() => focusedButton.focus())
      expect(focusedButton).toHaveFocus()

      act(() => toast.show({ id: 'operation', title: 'Готово', loading: false, duration: 200 }))
      advance(200)
      if (name === 'Закрыть уведомление') {
        expect(focusedButton).toHaveFocus()
        expect(screen.getByText('Готово')).toBeVisible()
        act(() => screen.getByRole('button', { name: 'Вне стека' }).focus())
        advance(200)
      } else {
        expect(focusedButton).not.toBeInTheDocument()
      }
      expect(screen.queryByRole('status')).not.toBeInTheDocument()
    },
  )

  it('делает уходящую карточку inert целиком и возвращает доступ при повторном показе ID', () => {
    const toast = setupToast()
    const options = {
      id: 'exit',
      title: 'В работе',
      loading: true,
      details: <a href="#details">Открыть запись</a>,
      defaultDetailsOpen: true,
    }
    act(() => toast.show(options))
    const card = screen.getByRole('status')
    expect(card).not.toHaveAttribute('inert')
    expect(screen.getByRole('link')).toBeVisible()

    motionPreference.present = false
    act(() => toast.show({ ...options, title: 'Уходит' }))
    expect(card).toHaveAttribute('inert')
    expect(card).toHaveAttribute('aria-hidden', 'true')
    expect(screen.queryByRole('link')).not.toBeInTheDocument()

    motionPreference.present = true
    act(() => toast.show(options))
    expect(screen.getByRole('status')).toBe(card)
    expect(card).not.toHaveAttribute('inert')
    expect(screen.getByRole('link')).toBeVisible()
  })

  it('открывает детали сразу при defaultDetailsOpen', () => {
    const toast = setupToast()
    act(() => toast.show({ title: 'Итог', defaultDetailsOpen: true, details: <p>Две записи пропущены</p> }))
    expect(screen.getByRole('button', { name: 'Свернуть' })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Две записи пропущены')).toBeVisible()
  })
})

it.each(['expire', 'dismiss', 'complete'] as const)('settles temporary history actions on %s', outcome => {
  vi.useFakeTimers()
  const keep = vi.fn()
  const once = vi.fn()
  function Feed() {
    const toast = useToast()
    const { entries } = useNotificationFeed()
    return <>
      <button onClick={() => toast.show({
        id: 'temporary', title: 'Проверка', duration: 250,
        actions: [{ label: 'Детали проверки', onAct: keep, keepOpen: true }, { label: 'Разовое действие', onAct: once }],
      })}>Показать</button>
      <button onClick={() => toast.dismiss('temporary')}>Завершить</button>
      <div aria-label="История">
        {entries.flatMap(entry => entry.actions.map(action => <button key={action.label} onClick={action.onAct}>{action.label}</button>))}
      </div>
    </>
  }
  render(<ToastProvider keepHistory><Feed /></ToastProvider>)
  fireEvent.click(screen.getByText('Показать'))
  const history = within(screen.getByLabelText('История'))
  expect(history.getAllByRole('button')).toHaveLength(2)
  if (outcome === 'expire') act(() => vi.advanceTimersByTime(251))
  if (outcome === 'dismiss') fireEvent.click(screen.getByRole('button', { name: 'Закрыть уведомление' }))
  if (outcome === 'complete') fireEvent.click(screen.getByText('Завершить'))
  expect(history.queryByRole('button', { name: 'Разовое действие' })).toBeNull()
  if (outcome === 'expire') {
    fireEvent.click(history.getByRole('button', { name: 'Детали проверки' }))
    expect(keep).toHaveBeenCalledOnce()
  } else {
    expect(history.queryByRole('button', { name: 'Детали проверки' })).toBeNull()
  }
  expect(once).not.toHaveBeenCalled()
})

it('publishes bottom viewport height while a toast is visible over the SaveBar', () => {
  const size = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return new DOMRect(0, 0, 300, this.dataset.slot === 'toast-viewport' ? 100 : 50)
  })
  const { unmount } = render(<ToastProvider><SaveBar open onSave={() => {}} /><Trigger /></ToastProvider>)
  const root = document.documentElement
  expect(root.style.getPropertyValue('--ui-toast-stack-height')).toBe('')
  fireEvent.click(screen.getByText('снять'))
  const viewport = screen.getByRole('region', { name: 'Уведомления' })
  expect(viewport).toHaveAttribute('data-position', 'bottom-right')
  expect(root.style.getPropertyValue('--ui-toast-stack-height')).toBe('100px')
  expect(root.style.getPropertyValue('--ui-save-bar-height')).toBe('50px')
  unmount()
  expect(root.style.getPropertyValue('--ui-toast-stack-height')).toBe('')
  size.mockRestore()
})

it.each([false, true])('invalidates an expired history action on unmount (StrictMode: %s)', strict => {
  vi.useFakeTimers()
  const onAct = vi.fn()
  const { result, unmount } = renderHook(() => ({ toast: useToast(), feed: useNotificationFeed() }), {
    wrapper({ children }: { children: ReactNode }) {
      const provider = <ToastProvider keepHistory={1}>{children}</ToastProvider>
      return strict ? <StrictMode>{provider}</StrictMode> : provider
    },
  })
  act(() => { result.current.toast.show({ title: 'Проверка', duration: 100, action: { label: 'Детали', onAct, keepOpen: true } }) })
  act(() => vi.advanceTimersByTime(110))
  expect(result.current.feed.unreadCount).toBe(1)
  const { onAct: savedAction } = result.current.feed.entries[0]!.actions[0]!
  act(savedAction)
  expect(onAct).toHaveBeenCalledOnce()
  onAct.mockClear()

  unmount()
  act(savedAction)
  expect(onAct).not.toHaveBeenCalled()
})
