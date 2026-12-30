import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { AppShell, Button, Dialog, Drawer, Field, Input, SaveBar } from '@sintezza/platform-ui-react'
import { initTheme } from '@sintezza/platform-ui-react/theme'
import './fixture.css'

const params = new URLSearchParams(location.search)
const scenario = params.get('final')
localStorage.setItem('test-mode', params.get('mode') ?? 'light')
initTheme({ themeStorageKey: 'test-mode', paletteStorageKey: 'test-palette' })
document.documentElement.dataset.react = React.version

function TestForm() {
  const [clicks, setClicks] = useState(0)
  return <div className="flex flex-col gap-4">
    {Array.from({ length: 28 }, (_, index) => (
      <Field key={index} label={`Setting ${index + 1}`}><Input defaultValue={`Value ${index + 1}`} /></Field>
    ))}
    <Field label="Last input"><Input onClick={() => setClicks(count => count + 1)} /></Field>
    <output className="sr-only" aria-label="Last input clicks">{clicks}</output>
  </div>
}

function Fixture() {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [dirty, setDirty] = useState(true)
  const [long, setLong] = useState(false)
  const [tallSummary, setTallSummary] = useState(false)
  const tall = scenario === 'tall'
  const both = scenario === 'both'
  const Surface = tall || scenario === 'dialog' ? Dialog : Drawer
  const saveBar = <SaveBar open={dirty} saveLabel="Save settings" onSave={() => setDirty(false)}
    className={tall ? (tallSummary ? 'h-[276px]' : 'h-[260px]') : undefined}
    targetLabel={tall ? 'Archived events' : undefined}
    confirm={tall ? { expected: 'archive' } : undefined}
    reason={tall ? { value: '', onChange: () => {}, required: true } : undefined}
    summary={tall ? <div>Archive the selected events{tallSummary && <div>Keep the processing history</div>}</div> : undefined}
    diff={<>
      <Button onClick={() => setLong(!long)}>Resize comparison</Button>
      {Array.from({ length: long ? 9 : 6 }, (_, index) => (
        <p key={index} className="py-1">Changed setting {index + 1}</p>
      ))}
    </>}
  />
  return <AppShell
    mobileBottomNav={tall ? [{ id: 'settings', label: 'Settings', href: '#settings' }] : undefined}
  >
    {scenario === 'shell' ? <><TestForm />{saveBar}</> : <>
      {both && <SaveBar open={dirty} onSave={() => setDirty(false)} />}
      <Button onClick={() => setDialogOpen(true)}>Open form</Button>
      <Surface open={dialogOpen} onClose={() => setDialogOpen(false)} title="Configuration" description="Edit settings"
        headerActions={both || tall ? (
          <Button onClick={both ? () => setDirty(false) : () => {
            setTallSummary(!tallSummary)
            setLong(false)
          }}>
            {both ? 'Close both bars' : 'Resize save bar'}
          </Button>
        ) : undefined}>
        <TestForm />
        {saveBar}
      </Surface>
    </>}
  </AppShell>
}

createRoot(document.getElementById('root')!).render(<Fixture />)
