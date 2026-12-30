import { act, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { OnboardingTour, type OnboardingStep } from './onboarding-tour'

const step: OnboardingStep = { id: 'search', target: '[data-tour="search"]', title: 'Find an item', description: 'Use search' }

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it.each([{ hidden: true }, { style: { display: 'none' } }])('uses the first visible match when the first target is %j', async hidden => {
  const scroll = vi.spyOn(Element.prototype, 'scrollIntoView')
  render(<>
    <button data-tour="search" {...hidden}>Hidden search</button>
    <button data-tour="search">Visible search</button>
    <OnboardingTour open item={{ id: 'search', kind: 'tour', steps: [step] }} onFinish={vi.fn()} />
  </>)
  const visible = screen.getByText('Visible search')
  vi.spyOn(visible, 'getClientRects').mockReturnValue([new DOMRect(10, 10, 50, 20)] as unknown as DOMRectList)
  expect(await screen.findByRole('dialog', { name: 'Find an item' })).toBeVisible()
  expect(scroll.mock.instances).toEqual([visible])
})

it('waits for a target that appears more than 250 ms after preparation', async () => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout', 'clearTimeout', 'performance'] })
  const onFinish = vi.fn()
  const prepared = { ...step, beforeShow: vi.fn() }
  const tour = <OnboardingTour open item={{ id: 'search', kind: 'tour', steps: [prepared] }} onFinish={onFinish} />
  const { rerender } = render(<>{tour}</>)
  await act(() => vi.advanceTimersByTimeAsync(350))
  expect(prepared.beforeShow).toHaveBeenCalledOnce()
  expect(onFinish).not.toHaveBeenCalled()
  rerender(<>{tour}<button data-tour="search">Late search</button></>)
  vi.spyOn(screen.getByText('Late search'), 'getClientRects').mockReturnValue([new DOMRect(10, 10, 50, 20)] as unknown as DOMRectList)
  await act(() => vi.advanceTimersToNextFrame())
  expect(screen.getByRole('dialog', { name: 'Find an item' })).toBeVisible()
  expect(prepared.beforeShow).toHaveBeenCalledOnce()
})

it.each([['full', '12px', '14'], ['reduced', '2px', '8']])(
  'updates the ring on transform motion and cleans up in %s mode',
  async (motion, borderRadius, corner) => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
    document.documentElement.dataset.motion = motion
    try {
      const surface = (open: boolean) => <>
        <section><button data-tour="search" style={{ borderRadius }}>Moving search</button></section>
        <OnboardingTour open={open} item={{ id: 'search', kind: 'tour', steps: [step] }} onFinish={vi.fn()} />
      </>
      const { rerender } = render(surface(true))
      const target = screen.getByText('Moving search')
      vi.spyOn(target, 'getClientRects').mockReturnValue([new DOMRect(80, 10, 50, 20)] as unknown as DOMRectList)
      vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(390)
      vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(900)
      const measure = vi.spyOn(target, 'getBoundingClientRect').mockReturnValue(new DOMRect(80, 10, 50, 20))
      await act(() => vi.advanceTimersToNextFrame())
      const ring = document.querySelector('[data-slot="onboarding-tour-ring"]')
      const mask = document.querySelector('mask')
      const cutout = mask?.querySelector('[data-tour-inset]')
      expect(mask?.id).toBeTruthy()
      expect(cutout).toHaveAttribute('rx', corner)
      expect(cutout).toHaveAttribute('y', '3')
      expect(document.querySelector('[data-slot="onboarding-tour-scrim"]')).toHaveAttribute('mask', `url(#${mask?.id})`)
      expect(ring).toHaveAttribute('x', '73')

      measure.mockReturnValue(new DOMRect(68, 10, 50, 20))
      await act(() => vi.advanceTimersToNextFrame())
      expect(ring).toHaveAttribute('x', motion === 'full' ? '61' : '73')

      await act(() => vi.advanceTimersByTimeAsync(1100))
      measure.mockClear()
      await act(() => vi.advanceTimersToNextFrame())
      expect(measure).not.toHaveBeenCalled()

      for (const [type, x] of [['transitionend', 52], ['animationend', 40]] as const) {
        measure.mockReturnValue(new DOMRect(x, 10, 50, 20))
        target.parentElement?.dispatchEvent(new Event(type))
        await act(() => vi.advanceTimersToNextFrame())
        expect(ring).toHaveAttribute('x', String(x - 7))
      }

      target.parentElement?.dispatchEvent(new Event('transitionend'))
      rerender(surface(false))
      expect(vi.getTimerCount()).toBe(0)
      target.parentElement?.dispatchEvent(new Event('animationend'))
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      delete document.documentElement.dataset.motion
    }
  },
)

it('hides the arrow when every placement overlaps the target', async () => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
  const size = new DOMRect(0, 0, 390, 260)
  vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(390)
  vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(260)
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(352)
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(160)
  render(<>
    <button data-tour="search">Full size target</button>
    <OnboardingTour open item={{ id: 'search', kind: 'tour', steps: [step] }} onFinish={vi.fn()} />
  </>)
  const target = screen.getByText('Full size target')
  vi.spyOn(target, 'getClientRects').mockReturnValue([size] as unknown as DOMRectList)
  vi.spyOn(target, 'getBoundingClientRect').mockReturnValue(size)
  await act(() => vi.advanceTimersToNextFrame())
  const panel = screen.getByRole('dialog', { name: 'Find an item' })
  expect(panel).toHaveAttribute('data-tour-positioned')
  expect(panel).not.toHaveAttribute('data-tour-arrow')
  expect(document.querySelector('mask [data-tour-inset]')).toHaveAttribute('width', '390')
})
