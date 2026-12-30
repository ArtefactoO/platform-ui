import React, { useState } from 'react'
import { Drawer, CopyButton, FirstRunSetupDialog, OnboardingProvider, useOnboarding, type OnboardingItem } from '@sintezza/platform-ui-react'

const welcome: OnboardingItem = {
  id: 'welcome', kind: 'tour',
  steps: [{ id: 'intro', target: '#workspace', title: 'Welcome', description: 'Overview of the workspace.' }],
}
const context: OnboardingItem = {
  id: 'context', kind: 'tour',
  steps: [{ id: 'details', target: '#workspace', title: 'Details', description: 'Inspect the workspace.' }],
}
const scenarios: Record<string, readonly OnboardingItem[]> = {
  welcome: [welcome],
  dismiss: [welcome, context],
  empty: [],
  version: [{ ...welcome, minVersion: '2.0.0' }],
  disabled: [{ ...welcome, enabled: false }],
  context: [context],
}

function TourActions() {
  const controls = useOnboarding()
  return <main>
    <h1 id="workspace">Workspace</h1>
    {controls?.restartTour && <button onClick={controls?.restartTour}>Restart</button>}
    {controls?.startTour && <button onClick={() => controls.startTour?.('context')}>Start context</button>}
  </main>
}

function DisabledCopyDrawer() {
  const [open, setOpen] = useState(false)
  return <main>
    <h1>Copy actions</h1>
    <button onClick={() => setOpen(true)}>Open details</button>
    <Drawer title="Copy details" open={open} onClose={() => setOpen(false)}>
      <CopyButton disabled value="example" label="Copy identifier" />
      <button>Continue</button>
    </Drawer>
  </main>
}

const setupThemeOptions = { themeStorageKey: 'fixture-theme', paletteStorageKey: 'fixture-palette' }

function SetupLanguages({ initialLanguage }: { initialLanguage: string }) {
  const [language, setLanguage] = useState(initialLanguage)
  return <>
    <main><h1>Preferences</h1></main>
    <FirstRunSetupDialog open themeOptions={setupThemeOptions} language={language} languages={['ru', 'en', 'fr', 'de']} onLanguageChange={setLanguage} />
  </>
}

export function RegressionFixture({ scenario, language }: { scenario: string; language: string }) {
  if (scenario === 'copy') return <DisabledCopyDrawer />
  if (scenario === 'languages') return <SetupLanguages initialLanguage={language} />
  return <OnboardingProvider setup={false} appId={scenario} appVersion="1.0.0" items={scenarios[scenario]!}>
    <TourActions />
  </OnboardingProvider>
}
