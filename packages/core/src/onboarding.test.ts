import { afterEach, expect, it } from 'vitest'
import { isFirstRunSetupDone, markFirstRunSetupDone, onboardingStorageKey, readOnboardingState, writeOnboardingState } from './onboarding'

afterEach(() => localStorage.clear())

it('validates stored arrays and isolates state by account and application', () => {
  const scope = { appId: 'inventory', userId: 'operator@example.test' }
  const key = onboardingStorageKey(scope)
  expect(key).not.toContain(scope.userId)
  localStorage.setItem(key, 'invalid JSON')
  expect(readOnboardingState(scope)).toEqual({ completedTours: [], seenIds: [] })
  localStorage.setItem(key, JSON.stringify({
    completedTours: ['welcome', 'welcome', false], seenIds: 'old', dismissedSetup: 'false',
  }))
  expect(readOnboardingState(scope)).toEqual({ completedTours: ['welcome'], seenIds: [] })
  writeOnboardingState(scope, { completedTours: ['welcome'], seenIds: ['feature'], dismissedSetup: true })
  expect(readOnboardingState(scope)).toEqual({ completedTours: ['welcome'], seenIds: ['feature'], dismissedSetup: true })
  expect(readOnboardingState({ ...scope, userId: 'other' }).completedTours).toEqual([])
  expect(readOnboardingState({ ...scope, appId: 'other' }).seenIds).toEqual([])
})

it('remembers setup without a shared cookie domain', () => {
  expect(isFirstRunSetupDone()).toBe(false)
  markFirstRunSetupDone()
  expect(localStorage.getItem('platform-ui:setup-done')).toBe('1')
  expect(isFirstRunSetupDone()).toBe(true)
})
