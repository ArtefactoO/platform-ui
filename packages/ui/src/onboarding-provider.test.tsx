import { act, fireEvent, render, screen } from '@testing-library/react'
import { onboardingStorageKey, readOnboardingState, writeOnboardingState } from '@sintezza/platform-ui-core'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { OnboardingProvider, useOnboarding, type OnboardingProviderProps } from './onboarding-provider'
import type { OnboardingItem } from './onboarding-tour'

const scope = { appId: 'inventory', userId: 'operator' }
const welcome: OnboardingItem = {
  id: 'welcome', kind: 'tour', steps: [{ id: 'intro', target: '[data-welcome]', title: 'Welcome', description: 'Overview' }],
}
const context: OnboardingItem = {
  id: 'context', kind: 'tour', steps: [{ id: 'details', target: '[data-context]', title: 'Details', description: 'Inspect the record' }],
}
const spotlight: OnboardingItem = {
  id: 'feature', kind: 'spotlight', steps: [{ id: 'feature', target: '[data-welcome]', title: 'Feature', description: 'Explore a change' }],
}

function Fixture({ items, target = true, setup = false, appVersion }: Pick<OnboardingProviderProps, 'items' | 'setup' | 'appVersion'> & { target?: boolean }) {
  return <OnboardingProvider {...scope} items={items} setup={setup} appVersion={appVersion} markFeaturesSeenOnWelcome={false}>
    <div data-welcome="">Workspace</div>
    {target && <div data-context="">Record</div>}
    <Controls />
  </OnboardingProvider>
}

function Controls() {
  const controls = useOnboarding()
  return <>
    {controls?.restartTour && <button onClick={controls?.restartTour}>Restart welcome</button>}
    {controls?.startTour && <button onClick={() => controls.startTour?.('context')}>Start context</button>}
    <button onClick={() => controls?.restartTour?.('context')}>Restart context</button>
    <button onClick={controls?.dismissAll}>Dismiss</button>
    <button onClick={controls?.resetOnboarding}>Reset</button>
  </>
}

async function advance(ms = 80) {
  await act(() => vi.advanceTimersByTimeAsync(ms))
}

function click(name: string) {
  fireEvent.click(screen.getByText(name, { selector: 'button' }))
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout', 'clearTimeout'] })
  vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([new DOMRect(10, 10, 50, 20)] as unknown as DOMRectList)
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  localStorage.clear()
})

it('waits for welcome and the context to be enabled, then runs the context once', async () => {
  const prepare = vi.fn()
  const item = { ...context, steps: [{ ...context.steps[0]!, beforeShow: prepare }] }
  const { rerender } = render(<Fixture items={[{ ...item, enabled: false }, welcome]} />)
  await advance()
  expect(screen.getByRole('dialog', { name: 'Welcome' })).toBeVisible()
  expect(prepare).not.toHaveBeenCalled()
  click('Готово')
  await advance()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(prepare).not.toHaveBeenCalled()

  rerender(<Fixture items={[item, welcome]} />)
  await advance()
  expect(screen.getByRole('dialog', { name: 'Details' })).toBeVisible()
  click('Готово')
  rerender(<Fixture items={[{ ...item, enabled: false }, welcome]} />)
  rerender(<Fixture items={[item, welcome]} />)
  await advance()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(prepare).toHaveBeenCalledTimes(1)
  expect(readOnboardingState(scope).completedTours).toEqual(['welcome', 'context'])
})

it.each([
  ['disabled', [{ ...context, enabled: false }]],
  ['removed', []],
] as const)('retries an unavailable tour after it was %s', async (_reason, inactive) => {
  const { rerender } = render(<Fixture items={[context]} target={false} />)
  await advance()
  rerender(<Fixture items={[context]} />)
  await advance()
  expect(screen.queryByRole('dialog')).toBeNull()

  rerender(<Fixture items={inactive} />)
  rerender(<Fixture items={[context]} />)
  await advance()
  expect(screen.getByRole('dialog', { name: 'Details' })).toBeVisible()
})

it('clears unavailable targets on reset', async () => {
  const { rerender } = render(<Fixture items={[context]} target={false} />)
  await advance()
  rerender(<Fixture items={[context]} />)
  await advance()
  expect(screen.queryByRole('dialog')).toBeNull()
  click('Reset')
  await advance()
  expect(screen.getByRole('dialog', { name: 'Details' })).toBeVisible()
})

it('persists dismissal via the tour button and replays all onboarding after reset', async () => {
  writeOnboardingState(scope, { completedTours: ['welcome'], seenIds: [] })
  const items = [welcome, context, spotlight]
  const first = render(<Fixture items={items} />)
  await advance()
  expect(screen.getByRole('dialog', { name: 'Details' })).toBeVisible()
  click('Отключить подсказки')
  await advance()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(readOnboardingState(scope)).toEqual({ completedTours: ['welcome'], seenIds: [], dismissedAll: true })
  first.unmount()

  const { rerender } = render(<Fixture items={[welcome, spotlight]} />)
  await advance()
  expect(screen.queryByRole('dialog')).toBeNull()
  rerender(<Fixture items={items} />)
  await advance()
  expect(screen.queryByRole('dialog')).toBeNull()

  writeOnboardingState(scope, { completedTours: ['welcome', 'context'], seenIds: ['feature'], dismissedSetup: true, dismissedAll: true })
  click('Reset')
  expect(JSON.parse(localStorage.getItem(onboardingStorageKey(scope))!)).toEqual({
    completedTours: [], seenIds: [], dismissedSetup: false, dismissedAll: false,
  })
  await advance()
  expect(screen.getByRole('dialog', { name: 'Welcome' })).toBeVisible()
  click('Готово')
  await advance()
  expect(screen.getByRole('dialog', { name: 'Details' })).toBeVisible()
  click('Готово')
  await advance()
  expect(screen.getByRole('dialog', { name: 'Feature' })).toBeVisible()
  click('Понятно')
  expect(readOnboardingState(scope).seenIds).toEqual(['feature'])
})

it('restarts an unavailable context by id and keeps the default welcome action', async () => {
  writeOnboardingState(scope, { completedTours: ['welcome'], seenIds: [] })
  const items = [welcome, context, spotlight]
  const { rerender } = render(<Fixture items={items} target={false} />)
  await advance()
  await advance()
  expect(screen.getByRole('dialog', { name: 'Feature' })).toBeVisible()
  click('Dismiss')
  rerender(<Fixture items={items} />)
  await advance()
  expect(screen.queryByRole('dialog')).toBeNull()

  click('Restart context')
  await advance()
  expect(screen.getByRole('dialog', { name: 'Details' })).toBeVisible()
  expect(readOnboardingState(scope).dismissedAll).toBeUndefined()
  click('Готово')
  await advance()
  expect(screen.getByRole('dialog', { name: 'Feature' })).toBeVisible()
  click('Понятно')

  click('Restart context')
  await advance()
  expect(screen.getByRole('dialog', { name: 'Details' })).toBeVisible()
  click('Готово')
  click('Restart welcome')
  await advance()
  expect(screen.getByRole('dialog', { name: 'Welcome' })).toBeVisible()
})

it('keeps context tours behind setup even when there is no welcome', async () => {
  render(<Fixture items={[context]} setup={{ setupKey: 'onboarding-test-setup' }} />)
  await advance()
  expect(screen.getByRole('dialog', { name: 'Настройте интерфейс' })).toBeVisible()
  expect(screen.queryByRole('dialog', { name: 'Details' })).toBeNull()
  click('Продолжить')
  await advance()
  expect(screen.getByRole('dialog', { name: 'Details' })).toBeVisible()
})

it('restarts welcome with a direct click after completion and clears dismissal', async () => {
  const { rerender } = render(<Fixture items={[welcome]} />)
  await advance()
  click('Готово')
  await advance()
  expect(screen.queryByRole('dialog')).toBeNull()

  click('Restart welcome')
  await advance()
  expect(screen.getByRole('dialog', { name: 'Welcome' })).toBeVisible()
  click('Готово')
  rerender(<Fixture items={[welcome, context]} />)
  await advance()
  expect(screen.getByRole('dialog', { name: 'Details' })).toBeVisible()
  click('Отключить подсказки')
  expect(readOnboardingState(scope).dismissedAll).toBe(true)
  await advance()
  expect(screen.queryByRole('dialog')).toBeNull()

  click('Restart welcome')
  await advance()
  expect(screen.getByRole('dialog', { name: 'Welcome' })).toBeVisible()
  expect(readOnboardingState(scope).dismissedAll).toBeUndefined()
})

it.each([
  ['empty items', []],
  ['minimum version above appVersion', [{ ...welcome, minVersion: '2.0.0' }]],
  ['disabled welcome', [{ ...welcome, enabled: false }]],
  ['spotlight only', [spotlight]],
] as const)('offers neither manual action with %s', (_reason, items) => {
  render(<Fixture items={items} appVersion="1.0.0" />)
  expect(screen.queryByText('Restart welcome')).not.toBeInTheDocument()
  expect(screen.queryByText('Start context')).not.toBeInTheDocument()
})

it('offers a manual context tour even without welcome', async () => {
  writeOnboardingState(scope, { completedTours: ['context'], seenIds: [], dismissedAll: true })
  render(<Fixture items={[context]} />)
  await advance()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.queryByText('Restart welcome')).not.toBeInTheDocument()
  click('Start context')
  await advance()
  expect(screen.getByRole('dialog', { name: 'Details' })).toBeVisible()
  expect(readOnboardingState(scope).dismissedAll).toBeUndefined()
})
