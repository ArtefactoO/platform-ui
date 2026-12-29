import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import {
  isFirstRunSetupDone, onboardingStorageKey, readOnboardingState, writeOnboardingState,
  type OnboardingState, type OnboardingStorageScope, type SetupPreferenceOptions,
} from '@sintezza/platform-ui-core'
import { OnboardingPreferences } from './onboarding-preferences'
import { FirstRunSetupDialog, type FirstRunSetupDialogProps } from './onboarding-setup-dialog'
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
  restartTour?: () => void
}

const OnboardingContext = createContext<OnboardingControls | null>(null)

export function useOnboarding(): OnboardingControls | null {
  return useContext(OnboardingContext)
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
  const [unavailable, setUnavailable] = useState<readonly string[]>([])
  const [manualRun, setManualRun] = useState(0)
  const setupEnabled = setup !== false

  useEffect(() => {
    setState(readOnboardingState({ appId, userId }))
    setSetupOpen(setupEnabled && !isFirstRunSetupDone({ cookieDomain: setupOptions.cookieDomain, setupKey: setupOptions.setupKey }))
  }, [appId, userId, setupEnabled, setupOptions.cookieDomain, setupOptions.setupKey])

  const eligible = items.filter(item => !item.minVersion || (appVersion !== undefined && versionOrder.compare(appVersion, item.minVersion) >= 0))
  const welcome = eligible.find(item => item.kind === 'tour' && item.id === welcomeId)
  const welcomeComplete = state?.completedTours.includes(welcomeId)
  const available = eligible.filter(item => !unavailable.includes(item.id))
  const pendingTour = state && !state.dismissedSetup && available.find(item => item.kind === 'tour' &&
    !state.completedTours.includes(item.id) && (item === welcome || !welcome || welcomeComplete))
  const pendingSpotlight = state && (!welcome || welcomeComplete) && available.find(item => item.kind === 'spotlight' &&
    !state.seenIds.includes(item.id))
  const active = !state || setupOpen ? undefined : manualRun ? welcome : (pendingTour || pendingSpotlight || undefined)

  function save(changes: Partial<OnboardingState>) {
    if (!state) return
    const stored = readOnboardingState(scope)
    const next = {
      ...stored,
      ...state,
      ...changes,
      completedTours: [...new Set([...stored.completedTours, ...state.completedTours, ...(changes.completedTours ?? [])])],
      seenIds: [...new Set([...stored.seenIds, ...state.seenIds, ...(changes.seenIds ?? [])])],
    }
    writeOnboardingState(scope, next)
    setState(next)
  }

  return (
    <OnboardingContext.Provider value={{ restartTour: welcome ? () => setManualRun(run => run + 1) : undefined }}>
      {children}
      {setup !== false && (
        <FirstRunSetupDialog {...setupOptions} open={setupOpen} onComplete={() => {
          setSetupOpen(false)
          setup?.onComplete?.()
        }} onSkip={() => {
          save({ dismissedSetup: true })
          setSetupOpen(false)
          setup?.onSkip?.()
        }} />
      )}
      {active && <OnboardingTour key={`${active.id}:${manualRun}`} open item={active} onFinish={result => {
        if (result === 'unavailable') setUnavailable(current => [...current, active.id])
        else if (active.kind === 'tour') save({
          completedTours: [active.id],
          seenIds: active === welcome && !welcomeComplete && markFeaturesSeenOnWelcome
            ? eligible.filter(item => item.kind === 'spotlight').map(item => item.id)
            : [],
        })
        else save({ seenIds: [active.id] })
        setManualRun(0)
      }} />}
    </OnboardingContext.Provider>
  )
}
