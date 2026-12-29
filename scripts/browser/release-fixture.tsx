import { useRef, useState } from 'react'
import {
  AccountMenu, AppShell, Button, ChangeMark, ConfirmDialog, Countdown, DataTable, DiffBlock,
  FirstRunSetupDialog, SecretRevealDialog, Select, TimezoneProvider, type ColumnDef, type DataTableHandle, type SelectOption,
} from '@sintezza/platform-ui-react'
import { createI18n } from '@sintezza/platform-ui-react/i18n'
import { initTheme } from '@sintezza/platform-ui-react/theme'
import { customPalettes, defaultPalette } from './release-palette.mjs'

const themeOptions = { themeStorageKey: 'app-theme', paletteStorageKey: 'app-palette', cookieDomain: 'platform.test', customPalettes, defaultPalette }
const { Provider } = createI18n({}, { storageKey: 'release-language', languages: ['uz', 'en', 'ru'] })
const rows = Array.from({ length: 100 }, (_, index) => ({ id: String(index), name: `Vazifa ${index}` }))
const columns: ColumnDef<(typeof rows)[number]>[] = [
  { accessorKey: 'id', header: 'Raqam', size: 100 },
  { accessorKey: 'name', header: 'Vazifa', size: 130 },
]

interface TaskOption extends SelectOption { options?: { pinned: boolean } }
const defaultPriority: TaskOption = { value: 'any', label: 'Barchasi', options: { pinned: true } }

export function initializeReleaseTheme() {
  const root = document.documentElement
  const getAccent = () => root.style.getPropertyValue('--accent')
  root.dataset.firstPalette = root.dataset.palette
  root.dataset.firstTheme = root.dataset.theme
  root.dataset.firstAccent = getAccent()
  initTheme(themeOptions)
  root.dataset.reactAccent = getAccent()
}

function ReleaseComponents() {
  const table = useRef<DataTableHandle>(null)
  const [dialog, setDialog] = useState<'confirm' | 'secret' | 'masked-secret' | 'setup' | null>(null)
  const [verification, setVerification] = useState<'error' | 'checking' | 'done'>('error')
  const openSecret = (masked: boolean) => {
    setVerification('error')
    setDialog(masked ? 'masked-secret' : 'secret')
  }
  const [changes, setChanges] = useState(0)
  const [deadline] = useState(() => Date.now() + 20_000)
  const close = () => setDialog(null)
  const nonce = (window as Window & { __webpack_nonce__?: string }).__webpack_nonce__

  return (
    <AppShell
      topbar={<AccountMenu user={{ name: 'Operator' }} themeOptions={themeOptions} />}
      sidebar={<nav aria-label="Bo‘limlar"><a href="#release-main">Vazifalar</a></nav>}
      sidebarStatus={<span className="text-sm">Tizim tayyor</span>}
      sidebarFooter={<span className="text-sm">Ish maydoni</span>}
    >
      <div id="release-main">
        <h1>Vazifalar</h1>
        <div className="release-actions">
          <Button onClick={() => setDialog('confirm')}>O‘chirish</Button>
          <Button onClick={() => openSecret(false)}>Tekshirish</Button>
          <Button onClick={() => openSecret(true)}>Niqob bilan tekshirish</Button>
          <Button onClick={() => setDialog('setup')}>Sozlash</Button>
        </div>
      </div>
      <Select aria-label="Ustuvorlik" nonce={nonce} defaultValue="any" options={[
        defaultPriority,
        { label: 'Darajalar', options: [{ value: 'normal', label: 'Oddiy' }, { value: 'urgent', label: 'Shoshilinch' }] },
      ]} />
      <div><Countdown deadline={deadline} /> <ChangeMark kind="change" /></div>
      <DiffBlock lines={[{ type: 'change', content: ' holat: tayyor', oldLine: 1, newLine: 1 }]} />
      <div className="release-table">
        <div className="release-actions">
          <Button onClick={() => table.current?.focusRow('85')}>85-qatorga o‘tish</Button>
          <output aria-label="Kenglik o‘zgarishlari">{changes}</output>
        </div>
        <DataTable label="Vazifalar ro‘yxati" ref={table} rows={rows} columns={columns} getRowId={row => row.id}
          virtual={{ height: 224, rowHeight: 36 }} keyboardNavigation enableColumnResizing persistKey="release"
          onColumnSizingChange={() => setChanges(count => count + 1)} />
      </div>
      <ConfirmDialog open={dialog === 'confirm'} onClose={close} onConfirm={close}
        title="Vazifani o‘chirasizmi?" description="Vazifa ro‘yxatdan o‘chiriladi." confirmLabel="O‘chirish" tone="danger" />
      <SecretRevealDialog open={dialog === 'secret' || dialog === 'masked-secret'} onClose={close} title="Namuna qiymati"
        value="sample-placeholder" warning="Qiymatni saqlang." verifying={verification === 'checking'}
        maskedByDefault={dialog === 'masked-secret'} verificationError={verification === 'error'} onRetryVerify={() => {
          setVerification('checking')
          window.setTimeout(() => setVerification('done'), 700)
        }} />
      <FirstRunSetupDialog open={dialog === 'setup'} themeOptions={themeOptions} onComplete={close} onSkip={close} />
    </AppShell>
  )
}

export function ReleaseFixture() {
  return <Provider><TimezoneProvider storageKey="release-zone"><ReleaseComponents /></TimezoneProvider></Provider>
}
