import { act, render, screen } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { createI18n } from '@sintezza/platform-ui-core/i18n'
import { Countdown, ElapsedTime } from './elapsed-time'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('pauses both clocks while hidden and expires once per deadline in StrictMode', () => {
  vi.useFakeTimers()
  vi.setSystemTime(20_000)
  let hidden = false
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden)
  const onExpire = vi.fn()
  const { Provider } = createI18n({}, { storageKey: 'countdown-language', languages: ['uz'] })
  const fixture = (deadline: string | number) => (
    <StrictMode><Provider>
      <ElapsedTime startedAt={15_000} />
      <Countdown deadline={deadline} onExpire={onExpire} />
    </Provider></StrictMode>
  )
  const { rerender } = render(fixture(new Date(23_000).toISOString()))
  const [elapsed, countdown] = screen.getAllByRole('timer')
  expect(elapsed).toHaveTextContent('00:05 o‘tdi')
  expect(countdown).toHaveTextContent('00:03 qoldi')
  act(() => {
    hidden = true
    document.dispatchEvent(new Event('visibilitychange'))
    vi.advanceTimersByTime(4_000)
  })
  expect(elapsed).toHaveTextContent('00:05')
  expect(countdown).toHaveTextContent('00:03')
  expect(onExpire).not.toHaveBeenCalled()
  act(() => {
    hidden = false
    document.dispatchEvent(new Event('visibilitychange'))
  })
  expect(elapsed).toHaveTextContent('00:09')
  expect(countdown).toHaveTextContent('Vaqt tugadi')
  expect(onExpire).toHaveBeenCalledOnce()
  rerender(fixture(25_000))
  act(() => vi.advanceTimersByTime(2_000))
  expect(onExpire).toHaveBeenCalledTimes(2)
})

it('can keep counting while hidden and display a custom expired label', () => {
  vi.useFakeTimers()
  vi.setSystemTime(0)
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  render(<Countdown deadline={1_000} pauseWhenHidden={false} expiredLabel={<strong>Finished</strong>} />)
  act(() => vi.advanceTimersByTime(1_000))
  expect(screen.getByRole('timer')).toHaveTextContent('Finished')
})
