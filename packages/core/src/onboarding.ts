import { readPreferenceCookie, writePreferenceCookie } from './preference-cookie'

export const DEFAULT_SETUP_KEY = 'platform-ui:setup-done'

export interface SetupPreferenceOptions {
  cookieDomain?: string
  setupKey?: string
}

export function isFirstRunSetupDone({ cookieDomain, setupKey = DEFAULT_SETUP_KEY }: SetupPreferenceOptions = {}): boolean {
  if (readPreferenceCookie(setupKey, cookieDomain) === '1') return true
  try { return localStorage.getItem(setupKey) === '1' } catch { return false }
}

export function markFirstRunSetupDone({ cookieDomain, setupKey = DEFAULT_SETUP_KEY }: SetupPreferenceOptions = {}): void {
  writePreferenceCookie(setupKey, '1', cookieDomain)
  try { localStorage.setItem(setupKey, '1') } catch { /* The cookie may still be available. */ }
}

export interface OnboardingStorageScope {
  appId: string
  userId?: string | null
}

export interface OnboardingState {
  completedTours: string[]
  seenIds: string[]
  dismissedSetup?: boolean
  dismissedAll?: boolean
}

export function onboardingStorageKey({ appId, userId }: OnboardingStorageScope): string {
  let hash = 0xcbf29ce484222325n
  for (const char of userId ?? '') {
    hash = BigInt.asUintN(64, (hash ^ BigInt(char.codePointAt(0)!)) * 0x100000001b3n)
  }
  const userScope = userId ? hash.toString(16).padStart(16, '0') : 'anonymous'
  return `platform-ui:onboarding:${encodeURIComponent(appId)}:${userScope}`
}

function stringIds(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === 'string'))] : []
}

export function readOnboardingState(scope: OnboardingStorageScope): OnboardingState {
  let state: Partial<OnboardingState> | null = null
  try { state = JSON.parse(localStorage.getItem(onboardingStorageKey(scope)) ?? 'null') } catch { /* Invalid or blocked storage starts fresh. */ }
  return {
    completedTours: stringIds(state?.completedTours),
    seenIds: stringIds(state?.seenIds),
    ...(state?.dismissedSetup === true && { dismissedSetup: true }),
    ...(state?.dismissedAll === true && { dismissedAll: true }),
  }
}

export function writeOnboardingState(scope: OnboardingStorageScope, state: OnboardingState): void {
  try { localStorage.setItem(onboardingStorageKey(scope), JSON.stringify(state)) } catch { /* Keep in-memory state when storage is blocked. */ }
}
