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
