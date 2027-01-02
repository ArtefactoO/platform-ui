import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  isFirstRunSetupDone, onboardingStorageKey, readOnboardingState, writeOnboardingState,
  type OnboardingState, type OnboardingStorageScope, type SetupPreferenceOptions,
} from '@sintezza/platform-ui-core'
import { OnboardingPreferences } from './onboarding-preferences'
import { FirstRunSetupDialog, type FirstRunSetupDialogProps } from './onboarding-setup-dialog'
import { ActiveTourContext } from './onboarding-state'
import { OnboardingTour, type OnboardingItem } from './onboarding-tour'

export interface OnboardingProviderProps extends OnboardingStorageScope, SetupPreferenceOptions {
  items: readonly OnboardingItem[]
  children: ReactNode
  setup?: false | Omit<FirstRunSetupDialogProps, 'open'>
  welcomeId?: string
  appVersion?: string
  markFeaturesSeenOnWelcome?: boolean
}

export interface OnboardingControls {
  restartTour?: (id?: string | { readonly type?: string }) => void
  startTour?: (id: string) => void
  dismissAll?: () => void
  resetOnboarding?: () => void
}

const OnboardingContext = createContext<OnboardingControls | null>(null)

export function useOnboarding(): OnboardingControls | null {
  return useContext(OnboardingContext)
}

export function useRestartWelcomeTour(): OnboardingControls['restartTour'] {
  return useOnboarding()?.restartTour
}

export function OnboardingProvider(props: OnboardingProviderProps) {
  const setup = props.setup || undefined
  return (
    <OnboardingPreferences cookieDomain={setup?.cookieDomain ?? props.cookieDomain} languages={setup?.languages}>
      <ScopedOnboarding key={onboardingStorageKey(props)} {...props} />
    </OnboardingPreferences>
  )
}

const versionOrder = new Intl.Collator('en', { numeric: true })

function ScopedOnboarding({
  appId, userId, items, children, setup, cookieDomain, setupKey, welcomeId = 'welcome',
  appVersion, markFeaturesSeenOnWelcome = true,
}: OnboardingProviderProps) {
  const scope = { appId, userId }
  const setupProps = setup || undefined
  const setupOptions = { ...setupProps, cookieDomain: setupProps?.cookieDomain ?? cookieDomain, setupKey: setupProps?.setupKey ?? setupKey }
  const [state, setState] = useState<OnboardingState | null>(null)
  const [setupOpen, setSetupOpen] = useState(false)
  const [handoffFromSetup, setHandoffFromSetup] = useState(false)
  const [unavailable, setUnavailable] = useState<readonly string[]>([])
  const [run, setRun] = useState<{ id?: string; key: number }>({ key: 0 })
  const setupEnabled = setup !== false

  useEffect(() => {
    setState(readOnboardingState({ appId, userId }))
    setSetupOpen(setupEnabled && !isFirstRunSetupDone({ cookieDomain: setupOptions.cookieDomain, setupKey: setupOptions.setupKey }))
  }, [appId, userId, setupEnabled, setupOptions.cookieDomain, setupOptions.setupKey])

  const eligible = useMemo(() => items.filter(item => item.enabled !== false &&
    (!item.minVersion || (appVersion !== undefined && versionOrder.compare(appVersion, item.minVersion) >= 0))), [items, appVersion])
  useEffect(() => {
    const ids = new Set(eligible.map(item => item.id))
    setUnavailable(current => current.some(id => !ids.has(id)) ? current.filter(id => ids.has(id)) : current)
    setRun(current => current.id !== undefined && !ids.has(current.id) ? { key: current.key } : current)
  }, [eligible])

  const welcome = eligible.find(item => item.kind === 'tour' && item.id === welcomeId)
  const welcomeComplete = state?.completedTours.includes(welcomeId)
  const available = eligible.filter(item => !unavailable.includes(item.id))
  const pendingTour = state && !state.dismissedAll && !state.dismissedSetup && available.find(item => item.kind === 'tour' &&
    !state.completedTours.includes(item.id) && (item === welcome || !welcome || welcomeComplete))
  const pendingSpotlight = state && !state.dismissedAll && (!welcome || welcomeComplete) && available.find(item => item.kind === 'spotlight' &&
    !state.seenIds.includes(item.id))
  const manualTour = eligible.find(item => item.kind === 'tour' && item.id === run.id)
  const active = !state || setupOpen ? undefined : manualTour || pendingTour || pendingSpotlight || undefined

  function persist(next: OnboardingState) {
    writeOnboardingState(scope, next)
    setState(next)
  }

  function save(changes: Partial<OnboardingState>) {
    if (!state) return
    const stored = readOnboardingState(scope)
    persist({
      ...stored,
      ...state,
      ...changes,
      completedTours: [...new Set([...stored.completedTours, ...state.completedTours, ...(changes.completedTours ?? [])])],
      seenIds: [...new Set([...stored.seenIds, ...state.seenIds, ...(changes.seenIds ?? [])])],
    })
  }

  function startTour(id: string) {
    if (!state || !eligible.some(item => item.kind === 'tour' && item.id === id)) return
    setHandoffFromSetup(false)
    save({ dismissedAll: false })
    setUnavailable(current => current.filter(unavailableId => unavailableId !== id))
    setRun(current => ({ id, key: current.key + 1 }))
  }

  const restartTour: OnboardingControls['restartTour'] = welcome
    ? id => startTour(typeof id === 'string' ? id : welcomeId)
    : undefined

  function dismissAll() {
    setHandoffFromSetup(false)
    save({ dismissedAll: true })
    setRun(current => ({ key: current.key }))
  }

  function resetOnboarding() {
    setHandoffFromSetup(false)
    persist({ completedTours: [], seenIds: [], dismissedSetup: false, dismissedAll: false })
    setUnavailable([])
    setRun(current => ({ key: current.key + 1 }))
  }

  return (
    <OnboardingContext.Provider value={{ restartTour, startTour: eligible.some(item => item.kind === 'tour') ? startTour : undefined, dismissAll, resetOnboarding }}>
      <ActiveTourContext.Provider value={active?.kind === 'tour'}>
        {children}
      </ActiveTourContext.Provider>
      {setup !== false && (
        <FirstRunSetupDialog {...setupOptions} open={setupOpen} onComplete={() => {
          setHandoffFromSetup(true)
          setSetupOpen(false)
          setup?.onComplete?.()
        }} onSkip={() => {
          save({ dismissedSetup: true })
          setSetupOpen(false)
          setup?.onSkip?.()
        }} />
      )}
      {active && (
        <OnboardingTour key={`${active.id}:${run.key}`} open item={active} handoffFromSetup={handoffFromSetup}
          onDismissAll={!manualTour && (items.length > 1 || active !== welcome) ? dismissAll : undefined}
          onFinish={result => {
            setHandoffFromSetup(false)
            if (result === 'unavailable') setUnavailable(current => [...current, active.id])
            else if (active.kind === 'tour') save({
              completedTours: [active.id],
              seenIds: active === welcome && !welcomeComplete && markFeaturesSeenOnWelcome
                ? eligible.filter(item => item.kind === 'spotlight').map(item => item.id)
                : [],
            })
            else save({ seenIds: [active.id] })
            if (manualTour) setRun(current => ({ key: current.key }))
          }}
        />
      )}
    </OnboardingContext.Provider>
  )
}
